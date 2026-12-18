import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { FeatureDisabledDomainError } from "../../shared/domain/domain-error";
import type { FeatureFlagReader } from "../../feature-flags/domain/ports/feature-flag-reader";
import { FEATURE_FLAGS_TOKENS } from "../../feature-flags/feature-flags.tokens";
import { DispatchOrder } from "../../ordering/application/dispatch-order";
import { GetOrderForAdmin } from "../../ordering/application/get-order-for-admin";
import { COURIER_TOKENS } from "../courier.tokens";
import type { CourierBooking } from "../domain/courier-booking.entity";
import { AlreadyBookedError, BookingNotFoundError, CourierGatewayError, OrderNotPackedError } from "../domain/courier.errors";
import type { CourierBookingRepository } from "../domain/ports/courier-booking.repository";
import type { CourierGateway } from "../domain/ports/courier-gateway";
import { buildCourierBookingInput } from "./build-courier-booking-input";
import type { CourierConfig } from "./courier-config";

export interface RetryManualCourierBookingInput {
  readonly orderId: string;
  readonly actorId: string | null;
  readonly now: Date;
}

export interface RetryManualCourierBookingResult {
  readonly booking: CourierBooking;
}

function flagKeyFor(courier: "pathao" | "steadfast"): string {
  return courier === "pathao" ? "courier.pathao_enabled" : "courier.steadfast_enabled";
}

/**
 * specs/courier-booking.md #7: the staff-triggered counterpart to
 * `RetryFailedCourierBookings`. `BookCourier`'s idempotency pre-check (and
 * the `courier_bookings_order_id_unique` constraint behind it) rejects
 * *any* existing row for an order, including a `queued_for_retry`/
 * `needs_manual_retry` placeholder that never produced a real
 * `consignmentId` — so once a booking exhausts its auto-retry budget there
 * was no way back in through `POST .../courier/book`. This use case instead
 * retries in place against the *existing* row, same as
 * `RetryFailedCourierBookings.retryOne`, never inserting a new one.
 *
 * Only a booking that hasn't actually succeeded yet (`consignmentId` still
 * null) can be retried this way — a booking that already has a real
 * consignment is rejected with `AlreadyBookedError`, same as a fresh
 * double-booking attempt.
 */
@Injectable()
export class RetryManualCourierBooking {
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

  async execute(input: RetryManualCourierBookingInput): Promise<RetryManualCourierBookingResult> {
    const booking = await this.bookings.findByOrderId(input.orderId);
    if (!booking) {
      throw new BookingNotFoundError();
    }
    const props = booking.toProps();
    if (props.consignmentId) {
      throw new AlreadyBookedError();
    }

    const order = await this.getOrderForAdmin.execute(input.orderId);
    if (order.status !== "packed") {
      throw new OrderNotPackedError(order.status);
    }

    const courier = booking.courier;
    if (!(await this.featureFlags.isEnabled(flagKeyFor(courier)))) {
      throw new FeatureDisabledDomainError(`${courier} bookings are currently disabled by an Owner.`);
    }

    const gatewayInput = buildCourierBookingInput(order, courier, props.codAmountPoisha, this.config);
    const gateway = courier === "pathao" ? this.pathaoGateway : this.steadfastGateway;

    try {
      const bookResult = await gateway.book(gatewayInput);
      await this.bookings.completeBooking(booking.id, {
        consignmentId: bookResult.consignmentId,
        trackingCode: bookResult.trackingCode,
        status: bookResult.status,
        bookedAt: input.now,
      });
      await this.dispatchOrder.execute({ orderId: input.orderId, now: input.now, actorId: input.actorId });
      await this.auditLog.record({
        actorType: input.actorId ? "staff" : "system",
        actorId: input.actorId,
        action: "courier.booking_succeeded",
        entityType: "order",
        entityId: input.orderId,
        before: { status: "packed" },
        after: { status: "dispatched", courier, consignmentId: bookResult.consignmentId },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.bookings.recordFailure(booking.id, {
        lastError: message,
        retryCount: props.retryCount + 1,
        nextRetryAt: null,
        needsManualRetry: true,
      });
      await this.auditLog.record({
        actorType: input.actorId ? "staff" : "system",
        actorId: input.actorId,
        action: "courier.manual_retry_failed",
        entityType: "order",
        entityId: input.orderId,
        before: null,
        after: { courier, error: message },
      });
      throw new CourierGatewayError(courier, message);
    }

    const updated = await this.bookings.findByOrderId(input.orderId);
    if (!updated) {
      throw new BookingNotFoundError();
    }
    return { booking: updated };
  }
}
