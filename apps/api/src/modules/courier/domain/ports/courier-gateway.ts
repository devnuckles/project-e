import type { CourierTrackingStatus } from "../courier.types";

/** specs/courier-booking.md #3: everything a courier's create-consignment call needs. */
export interface CourierBookingInput {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly recipientName: string;
  readonly recipientPhone: string;
  readonly addressLine: string;
  readonly district: string;
  readonly thana: string;
  /** #12: order.total_poisha - order.advance_paid_poisha, computed server-side by BookCourier — never entered freehand by staff. */
  readonly codAmountPoisha: number;
  readonly itemDescription: string;
  readonly weightGrams: number;
  readonly pickupStoreName: string;
  readonly pickupAddressLine: string;
  readonly pickupPhone: string;
}

export interface CourierBookResult {
  readonly consignmentId: string;
  readonly trackingCode: string | null;
  readonly status: CourierTrackingStatus;
}

export interface CourierStatusResult {
  readonly status: CourierTrackingStatus;
  readonly checkedAt: Date;
}

/**
 * specs/courier-booking.md "Judgment calls locked in for this build": one
 * adapter per courier (`LoggingPathaoGateway`/`LoggingSteadfastGateway` for
 * now, a real HTTP client later — swapping one in is a one-line change in
 * `courier.module.ts`, same precedent as `PaymentGateway`/`SmsGateway`).
 *
 * `book` throwing is the only failure signal `BookCourier`/
 * `RetryFailedCourierBookings` react to (timeout, 5xx, or this stand-in's
 * own simulated transient-failure path) — see each adapter's docblock.
 */
export interface CourierGateway {
  book(input: CourierBookingInput): Promise<CourierBookResult>;
  refreshStatus(consignmentId: string): Promise<CourierStatusResult>;
}
