import { randomUUID } from "node:crypto";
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
import type { Courier } from "../domain/courier.types";
import { AlreadyBookedError, CourierGatewayError, OrderNotPackedError, UnknownDistrictCourierError } from "../domain/courier.errors";
import type { CourierBookingRepository } from "../domain/ports/courier-booking.repository";
import type { CourierDistrictDefaultRepository } from "../domain/ports/courier-district-default.repository";
import type { CourierGateway } from "../domain/ports/courier-gateway";
import { buildCourierBookingInput, computeCodAmountPoisha } from "./build-courier-booking-input";
import type { CourierConfig } from "./courier-config";

export interface BookCourierInput {
  readonly orderId: string;
  readonly courierOverride?: Courier;
  readonly actorId: string | null;
  readonly now: Date;
}

export interface BookCourierResult {
  readonly booking: CourierBooking;
}

function flagKeyFor(courier: Courier): string {
  return courier === "pathao" ? "courier.pathao_enabled" : "courier.steadfast_enabled";
}

/**
 * specs/courier-booking.md #1-#4, #6, #12, test cases 1/2/10/11.
 *
 * Order of checks matters for correctness, not just tidiness:
 *   1. order must be `packed` (#1) — read via `GetOrderForAdmin`, never
 *      trusted from the client.
 *   2. idempotency pre-check (#6) — a cheap read that rejects an obvious
 *      double-click before resolving a courier or calling a gateway at all;
 *      the real guard is `insert`'s unique-constraint result below, which
 *      also catches the race this pre-check can't (two concurrent calls
 *      both passing the pre-check).
 *   3. resolve the courier: explicit override, else the district default,
 *      else reject (#2, Edge cases "District has no configured default
 *      courier") — never silently pick one.
 *   4. feature-flag kill switch for *whichever* courier was just resolved
 *      (new, "Judgment calls locked in for this build") — checked before
 *      the gateway call, so a disabled courier never gets a network call.
 *   5. COD = total - advance paid, computed here, never from client input (#12).
 *
 * If the gateway call itself throws (timeout/5xx, or this build's own
 * simulated-downtime test double), a `queued_for_retry` booking row is
 * still inserted so `RetryFailedCourierBookings` has something to pick up
 * (#7) — the order stays `packed` and the caller sees `CourierGatewayError`
 * rather than a silently lost booking request.
 */
@Injectable()
export class BookCourier {
  constructor(
    private readonly getOrderForAdmin: GetOrderForAdmin,
    private readonly dispatchOrder: DispatchOrder,
    @Inject(COURIER_TOKENS.BookingRepository) private readonly bookings: CourierBookingRepository,
    @Inject(COURIER_TOKENS.DistrictDefaultRepository) private readonly districtDefaults: CourierDistrictDefaultRepository,
    @Inject(COURIER_TOKENS.PathaoGateway) private readonly pathaoGateway: CourierGateway,
    @Inject(COURIER_TOKENS.SteadfastGateway) private readonly steadfastGateway: CourierGateway,
    @Inject(COURIER_TOKENS.Config) private readonly config: CourierConfig,
    @Inject(FEATURE_FLAGS_TOKENS.Reader) private readonly featureFlags: FeatureFlagReader,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: BookCourierInput): Promise<BookCourierResult> {
    const order = await this.getOrderForAdmin.execute(input.orderId);
    if (order.status !== "packed") {
      throw new OrderNotPackedError(order.status);
    }

    const existing = await this.bookings.findByOrderId(input.orderId);
    if (existing) {
      throw new AlreadyBookedError();
    }

    const courier = input.courierOverride ?? (await this.districtDefaults.findByDistrict(order.district))?.courier;
    if (!courier) {
      throw new UnknownDistrictCourierError(order.district);
    }

    if (!(await this.featureFlags.isEnabled(flagKeyFor(courier)))) {
      throw new FeatureDisabledDomainError(`${courier} bookings are currently disabled by an Owner.`);
    }

    const codAmountPoisha = computeCodAmountPoisha(order);
    const gatewayInput = buildCourierBookingInput(order, courier, codAmountPoisha, this.config);
    const gateway = courier === "pathao" ? this.pathaoGateway : this.steadfastGateway;

    const bookingId = randomUUID();
    let bookResult;
    try {
      bookResult = await gateway.book(gatewayInput);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const insertResult = await this.bookings.insert({
        id: bookingId,
        orderId: input.orderId,
        courier,
        consignmentId: null,
        trackingCode: null,
        status: "queued_for_retry",
        codAmountPoisha,
        bookedBy: input.actorId,
        bookedAt: null,
        lastError: message,
        retryCount: 0,
        nextRetryAt: new Date(input.now.getTime() + this.config.retryBackoffMinutes[0]! * 60_000),
      });
      if (insertResult === "already_booked") {
        throw new AlreadyBookedError();
      }
      await this.auditLog.record({
        actorType: input.actorId ? "staff" : "system",
        actorId: input.actorId,
        action: "courier.booking_failed",
        entityType: "order",
        entityId: input.orderId,
        before: null,
        after: { courier, error: message },
      });
      throw new CourierGatewayError(courier, message);
    }

    const insertResult = await this.bookings.insert({
      id: bookingId,
      orderId: input.orderId,
      courier,
      consignmentId: bookResult.consignmentId,
      trackingCode: bookResult.trackingCode,
      status: bookResult.status,
      codAmountPoisha,
      bookedBy: input.actorId,
      bookedAt: input.now,
    });
    if (insertResult === "already_booked") {
      throw new AlreadyBookedError();
    }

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

    const booking = await this.bookings.findByOrderId(input.orderId);
    if (!booking) {
      throw new Error("Booking vanished immediately after insert — this should be unreachable.");
    }
    return { booking };
  }
}
