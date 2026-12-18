import { Inject, Injectable } from "@nestjs/common";
import { GetOrderForAdmin } from "../../ordering/application/get-order-for-admin";
import { COURIER_TOKENS } from "../courier.tokens";
import { BookingNotFoundError } from "../domain/courier.errors";
import type { CourierBookingRepository } from "../domain/ports/courier-booking.repository";
import type { LabelGenerator, LabelOrderInput } from "../domain/ports/label-generator";

export interface GenerateCourierLabelInput {
  readonly orderId: string;
  readonly kind: "label" | "invoice";
}

/**
 * specs/courier-booking.md #11: a 4×6 label and an A4 invoice/packing slip,
 * generated per-order after a successful booking (an order with no booking
 * yet has nothing to print a consignment id/COD amount onto). "In bulk"
 * (also #11) is served by the admin UI issuing one of these calls per
 * selected order after `BulkBookCourier` succeeds, rather than a
 * zip/merge endpoint — the spec's own endpoint table lists only the
 * single-order `GET .../courier/label` route; a true multi-file bulk
 * download would need a new zip dependency this build didn't judge worth
 * adding for a "download N PDFs" convenience.
 */
@Injectable()
export class GenerateCourierLabel {
  constructor(
    private readonly getOrderForAdmin: GetOrderForAdmin,
    @Inject(COURIER_TOKENS.BookingRepository) private readonly bookings: CourierBookingRepository,
    @Inject(COURIER_TOKENS.LabelGenerator) private readonly labelGenerator: LabelGenerator
  ) {}

  async execute(input: GenerateCourierLabelInput): Promise<Buffer> {
    const order = await this.getOrderForAdmin.execute(input.orderId);
    const booking = await this.bookings.findByOrderId(input.orderId);
    if (!booking) {
      throw new BookingNotFoundError();
    }

    const labelOrder: LabelOrderInput = {
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      addressLine: order.addressLine,
      district: order.district,
      thana: order.thana,
      items: order.items,
      subtotalPoisha: order.subtotalPoisha,
      deliveryChargePoisha: order.deliveryChargePoisha,
      totalPoisha: order.totalPoisha,
      codAmountPoisha: booking.toProps().codAmountPoisha,
    };

    return input.kind === "label"
      ? this.labelGenerator.generateLabel(booking, labelOrder)
      : this.labelGenerator.generateInvoice(labelOrder, booking);
  }
}
