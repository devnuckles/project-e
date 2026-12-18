import type { CourierBooking } from "../courier-booking.entity";
import type { Courier, CourierTrackingStatus } from "../courier.types";

/**
 * `consignmentId`/`trackingCode`/`bookedAt` are null for a booking that
 * queued for retry on the *first* gateway attempt (BookCourier caught a
 * `book()` failure before any consignment existed) — `completeBooking`
 * fills them in once a retry eventually succeeds. A successful first
 * attempt supplies all three immediately.
 */
export interface InsertCourierBookingInput {
  readonly id: string;
  readonly orderId: string;
  readonly courier: Courier;
  readonly consignmentId: string | null;
  readonly trackingCode: string | null;
  readonly status: CourierTrackingStatus;
  readonly codAmountPoisha: number;
  readonly bookedBy: string | null;
  readonly bookedAt: Date | null;
  readonly lastError?: string | null;
  readonly retryCount?: number;
  readonly nextRetryAt?: Date | null;
}

export interface StatusUpdatePatch {
  readonly status: CourierTrackingStatus;
  readonly statusCheckedAt: Date;
}

export interface RetryFailurePatch {
  readonly lastError: string;
  readonly retryCount: number;
  readonly nextRetryAt: Date | null;
  readonly needsManualRetry: boolean;
}

export interface CompleteBookingPatch {
  readonly consignmentId: string;
  readonly trackingCode: string | null;
  readonly status: CourierTrackingStatus;
  readonly bookedAt: Date;
}

/**
 * specs/courier-booking.md "Data and API": `courier_bookings`.
 *
 * `insert` is the idempotency guard (spec #6/test case 10): the database's
 * unique constraint on `order_id` is the actual enforcement mechanism — this
 * returns `"already_booked"` instead of letting a raw pg unique-violation
 * leak into the application layer, same "return a result instead of
 * throwing a driver error" discipline as `OrderRepository.insert`'s
 * `"idempotency_conflict"`.
 */
export interface CourierBookingRepository {
  findByOrderId(orderId: string): Promise<CourierBooking | null>;
  findById(id: string): Promise<CourierBooking | null>;
  /** RecordCourierWebhookHint's Edge-case check: "webhook references an unknown consignment_id → logged and ignored". */
  findByConsignmentId(consignmentId: string): Promise<CourierBooking | null>;

  insert(input: InsertCourierBookingInput): Promise<"inserted" | "already_booked">;

  /** RefreshCourierStatus: overwrites status + status_checked_at only — never called with a failure, see that use case's docblock for why a failed refresh must never reach here. */
  updateStatus(bookingId: string, patch: StatusUpdatePatch): Promise<void>;

  /** RetryFailedCourierBookings / BookCourier's own initial-failure path: records a failed attempt without touching status. */
  recordFailure(bookingId: string, patch: RetryFailurePatch): Promise<void>;

  /** RetryFailedCourierBookings: a retry's `book()` call finally succeeded — fills in the consignment and clears the failure/retry state. */
  completeBooking(bookingId: string, patch: CompleteBookingPatch): Promise<void>;

  /** RetryFailedCourierBookings.execute(now)'s due-query: not yet exhausted, due now or earlier. */
  listNeedingRetry(now: Date): Promise<readonly CourierBooking[]>;
}
