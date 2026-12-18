import { Inject, Injectable } from "@nestjs/common";
import { COURIER_TOKENS } from "../courier.tokens";
import type { CourierBooking } from "../domain/courier-booking.entity";
import type { CourierBookingRepository } from "../domain/ports/courier-booking.repository";

/**
 * Not in the spec's own endpoint table (only book/refresh/label/webhooks
 * are listed there) — added per this task's explicit instruction to show
 * "booking status/consignment/tracking" on the order detail page (admin UI
 * section). Read-only: unlike `RefreshCourierStatus`, this never calls a
 * courier gateway — it's just "what do we already have stored", so the
 * order page can render the current booking without a network round trip
 * to Pathao/Steadfast on every page load.
 */
@Injectable()
export class GetCourierBookingForOrder {
  constructor(@Inject(COURIER_TOKENS.BookingRepository) private readonly bookings: CourierBookingRepository) {}

  async execute(orderId: string): Promise<CourierBooking | null> {
    return this.bookings.findByOrderId(orderId);
  }
}
