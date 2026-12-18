import { Inject, Injectable, Logger } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { FeatureFlagReader } from "../../feature-flags/domain/ports/feature-flag-reader";
import { FEATURE_FLAGS_TOKENS } from "../../feature-flags/feature-flags.tokens";
import { DispatchOrder } from "../../ordering/application/dispatch-order";
import { GetOrderForAdmin } from "../../ordering/application/get-order-for-admin";
import { COURIER_TOKENS } from "../courier.tokens";
import type { CourierBooking } from "../domain/courier-booking.entity";
import type { CourierBookingRepository } from "../domain/ports/courier-booking.repository";
import type { CourierGateway } from "../domain/ports/courier-gateway";
import { buildCourierBookingInput } from "./build-courier-booking-input";
import type { CourierConfig } from "./courier-config";

export type RetryOutcome = "succeeded" | "retry_scheduled" | "needs_manual_retry" | "skipped";

export interface RetryResult {
  readonly bookingId: string;
  readonly orderId: string;
  readonly outcome: RetryOutcome;
}

function flagKeyFor(courier: "pathao" | "steadfast"): string {
  return courier === "pathao" ? "courier.pathao_enabled" : "courier.steadfast_enabled";
}

/**
 * specs/courier-booking.md #7, test cases 4/5: the 1m/5m/15m/1h backoff
 * schedule ("Judgment calls locked in for this build" — adopted as
 * specced). `retryBackoffMinutes` (default `[1, 5, 15, 60]`) is both the
 * schedule *and* the retry budget: after `retryBackoffMinutes.length`
 * failed retry attempts (on top of the one that first queued the booking),
 * `needsManualRetry` is set and this stops picking the booking up again —
 * no infinite retry loop (test case 5).
 *
 * Deliberately **not** wired to `@nestjs/schedule`/a cron — same precedent
 * as `ConfirmationTimeoutWorker`: a plain injectable `execute(now)` method,
 * a human decides how it's actually triggered.
 *
 * A booking whose order is no longer `packed` (an operator intervened some
 * other way) is skipped, not force-retried — courier booking only ever
 * belongs to a `packed` order, and this worker shouldn't invent a new rule
 * about what to do with a stale row.
 */
@Injectable()
export class RetryFailedCourierBookings {
  private readonly logger = new Logger(RetryFailedCourierBookings.name);

  constructor(
    private readonly getOrderForAdmin: GetOrderForAdmin,
    private readonly dispatchOrder: DispatchOrder,
    @Inject(COURIER_TOKENS.BookingRepository) private readonly bookings: CourierBookingRepository,
    @Inject(COURIER_TOKENS.PathaoGateway) private readonly pathaoGateway: CourierGateway,
    @Inject(COURIER_TOKENS.SteadfastGateway) private readonly steadfastGateway: CourierGateway,
    @Inject(COURIER_TOKENS.Config) private readonly config: CourierConfig,
    @Inject(FEATURE_FLAGS_TOKENS.Reader) private readonly featureFlags: FeatureFlagReader,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(now: Date): Promise<readonly RetryResult[]> {
    const due = await this.bookings.listNeedingRetry(now);
    const results: RetryResult[] = [];

    for (const booking of due) {
      results.push(await this.retryOne(booking, now));
    }
    return results;
  }

  private async retryOne(booking: CourierBooking, now: Date): Promise<RetryResult> {
    const bookingId = booking.id;
    const orderId = booking.orderId;
    const courier = booking.courier;
    const retryCount = booking.retryCount;

    let order;
    try {
      order = await this.getOrderForAdmin.execute(orderId);
    } catch {
      this.logger.warn(`Skipping retry for booking ${bookingId}: order ${orderId} no longer exists.`);
      return { bookingId, orderId, outcome: "skipped" };
    }
    if (order.status !== "packed") {
      this.logger.warn(`Skipping retry for booking ${bookingId}: order ${orderId} is no longer "packed" (${order.status}).`);
      return { bookingId, orderId, outcome: "skipped" };
    }

    if (!(await this.featureFlags.isEnabled(flagKeyFor(courier)))) {
      return { bookingId, orderId, outcome: "skipped" };
    }

    const codAmountPoisha = booking.toProps().codAmountPoisha;
    const gatewayInput = buildCourierBookingInput(order, courier, codAmountPoisha, this.config);
    const gateway = courier === "pathao" ? this.pathaoGateway : this.steadfastGateway;

    try {
      const bookResult = await gateway.book(gatewayInput);
      await this.bookings.completeBooking(bookingId, {
        consignmentId: bookResult.consignmentId,
        trackingCode: bookResult.trackingCode,
        status: bookResult.status,
        bookedAt: now,
      });
      await this.dispatchOrder.execute({ orderId, now, actorId: null });
      await this.auditLog.record({
        actorType: "system",
        actorId: null,
        action: "courier.booking_succeeded",
        entityType: "order",
        entityId: orderId,
        before: { status: "packed" },
        after: { status: "dispatched", courier, consignmentId: bookResult.consignmentId },
      });
      return { bookingId, orderId, outcome: "succeeded" };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const newRetryCount = retryCount + 1;
      const exhausted = newRetryCount >= this.config.retryBackoffMinutes.length;

      if (exhausted) {
        await this.bookings.recordFailure(bookingId, {
          lastError: message,
          retryCount: newRetryCount,
          nextRetryAt: null,
          needsManualRetry: true,
        });
        await this.auditLog.record({
          actorType: "system",
          actorId: null,
          action: "courier.retry_exhausted",
          entityType: "order",
          entityId: orderId,
          before: null,
          after: { courier, retryCount: newRetryCount, error: message },
        });
        return { bookingId, orderId, outcome: "needs_manual_retry" };
      }

      const delayMinutes = this.config.retryBackoffMinutes[newRetryCount]!;
      await this.bookings.recordFailure(bookingId, {
        lastError: message,
        retryCount: newRetryCount,
        nextRetryAt: new Date(now.getTime() + delayMinutes * 60_000),
        needsManualRetry: false,
      });
      return { bookingId, orderId, outcome: "retry_scheduled" };
    }
  }
}
