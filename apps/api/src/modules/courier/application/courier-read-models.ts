import type { CourierBooking } from "../domain/courier-booking.entity";
import type { Courier, CourierTrackingStatus } from "../domain/courier.types";

export interface CourierBookingResponse {
  readonly id: string;
  readonly orderId: string;
  readonly courier: Courier;
  readonly consignmentId: string | null;
  readonly trackingCode: string | null;
  readonly status: CourierTrackingStatus;
  readonly statusCheckedAt: string | null;
  readonly codAmountPoisha: number;
  readonly bookedBy: string | null;
  readonly bookedAt: string | null;
  readonly lastError: string | null;
  readonly retryCount: number;
  readonly needsManualRetry: boolean;
}

export function toCourierBookingResponse(booking: CourierBooking): CourierBookingResponse {
  const props = booking.toProps();
  return {
    id: props.id,
    orderId: props.orderId,
    courier: props.courier,
    consignmentId: props.consignmentId,
    trackingCode: props.trackingCode,
    status: props.status,
    statusCheckedAt: props.statusCheckedAt ? props.statusCheckedAt.toISOString() : null,
    codAmountPoisha: props.codAmountPoisha,
    bookedBy: props.bookedBy,
    bookedAt: props.bookedAt ? props.bookedAt.toISOString() : null,
    lastError: props.lastError,
    retryCount: props.retryCount,
    needsManualRetry: props.needsManualRetry,
  };
}
