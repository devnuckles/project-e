import type { Courier, CourierTrackingStatus } from "./courier.types";

export interface CourierBookingProps {
  readonly id: string;
  readonly orderId: string;
  readonly courier: Courier;
  readonly consignmentId: string | null;
  readonly trackingCode: string | null;
  readonly status: CourierTrackingStatus;
  readonly statusCheckedAt: Date | null;
  readonly codAmountPoisha: number;
  readonly bookedBy: string | null;
  readonly bookedAt: Date | null;
  readonly lastError: string | null;
  readonly retryCount: number;
  /** When `RetryFailedCourierBookings` should next attempt this booking — null once it stops auto-retrying (success or needsManualRetry). */
  readonly nextRetryAt: Date | null;
  /** spec #7: set after the 4th failed attempt — surfaced on the order and the dashboard, never auto-retried again. */
  readonly needsManualRetry: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * `courier_bookings` row wrapper (specs/courier-booking.md "Data and API").
 * One per order, enforced by a unique constraint on `order_id` — spec #6's
 * idempotent-booking guarantee lives at the database level, not here; this
 * class is a plain data holder, same role as `Order`/`OrderItem`.
 */
export class CourierBooking {
  constructor(private readonly props: CourierBookingProps) {}

  get id(): string {
    return this.props.id;
  }

  get orderId(): string {
    return this.props.orderId;
  }

  get courier(): Courier {
    return this.props.courier;
  }

  get status(): CourierTrackingStatus {
    return this.props.status;
  }

  get retryCount(): number {
    return this.props.retryCount;
  }

  get needsManualRetry(): boolean {
    return this.props.needsManualRetry;
  }

  get nextRetryAt(): Date | null {
    return this.props.nextRetryAt;
  }

  toProps(): CourierBookingProps {
    return { ...this.props };
  }
}
