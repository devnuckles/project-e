import type { CourierBooking } from "../courier-booking.entity";

/** The minimal order shape label/invoice generation needs — kept local rather than importing Ordering's `Order` entity, same ports-and-adapters boundary as the rest of this module. */
export interface LabelOrderInput {
  readonly orderNumber: string;
  readonly customerName: string;
  readonly customerPhone: string;
  readonly addressLine: string;
  readonly district: string;
  readonly thana: string;
  readonly items: readonly { readonly sku: string; readonly size: string; readonly quantity: number; readonly lineTotalPoisha: number }[];
  readonly subtotalPoisha: number;
  readonly deliveryChargePoisha: number;
  readonly totalPoisha: number;
  readonly codAmountPoisha: number;
}

/**
 * specs/courier-booking.md #11: 4×6 label and an A4 invoice/packing slip
 * with Bangla-capable text. `PdfkitLabelGenerator` is the one real
 * implementation (pdfkit, per "Judgment calls locked in for this build") —
 * this port exists so the application layer never imports pdfkit directly.
 */
export interface LabelGenerator {
  generateLabel(booking: CourierBooking, order: LabelOrderInput): Promise<Buffer>;
  generateInvoice(order: LabelOrderInput, booking: CourierBooking): Promise<Buffer>;
}
