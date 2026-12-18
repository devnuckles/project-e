import { Injectable } from "@nestjs/common";
import PDFDocument from "pdfkit";
import type { CourierBooking } from "../domain/courier-booking.entity";
import type { LabelGenerator, LabelOrderInput } from "../domain/ports/label-generator";

const POISHA_PER_TAKA = 100;

function formatTaka(poisha: number): string {
  const taka = Math.floor(poisha / POISHA_PER_TAKA);
  const remainder = poisha % POISHA_PER_TAKA;
  const takaFormatted = taka.toLocaleString("en-US");
  return remainder === 0 ? `Tk ${takaFormatted}` : `Tk ${takaFormatted}.${remainder.toString().padStart(2, "0")}`;
}

function collectBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

/**
 * specs/courier-booking.md #11, "Judgment calls locked in for this build":
 * pdfkit (pure JS, no native build step) generates both the 4×6 courier
 * label and the A4 invoice/packing slip.
 *
 * Known limitation, called out here and in the build report: AGENTS.md
 * requires Bangla text to render in `Hind Siliguri`, but pdfkit only ships
 * its built-in Helvetica/Times/Courier font set — embedding a real Bangla
 * TTF (and shaping complex conjuncts correctly) is a font-asset/shaping
 * project of its own, out of scope for this build. `BANGLA_FONT_NAME`
 * documents the intended font name so a future pass can embed
 * `brand/brand-kit`'s Hind Siliguri file via `doc.registerFont` — until
 * then, every document is Latin-script only (order number, address,
 * amounts, SKUs), which this codebase's own order/product data already is
 * in R1 (no Bangla product titles are rendered on these documents today).
 */
const BANGLA_FONT_NAME = "Hind Siliguri";

@Injectable()
export class PdfkitLabelGenerator implements LabelGenerator {
  async generateLabel(booking: CourierBooking, order: LabelOrderInput): Promise<Buffer> {
    // 4x6 inch at 72 dpi.
    const doc = new PDFDocument({ size: [288, 432], margin: 12 });
    const props = booking.toProps();

    doc.fontSize(14).text("QUEEN'S EXPORT", { align: "center" });
    doc.moveDown(0.3);
    doc.fontSize(9).text(`Courier: ${props.courier.toUpperCase()}`, { align: "center" });
    doc.moveDown(0.5);

    doc.fontSize(8).text(`Consignment ID (${BANGLA_FONT_NAME} unavailable — Latin only):`, { continued: false });
    doc.fontSize(11).text(props.consignmentId ?? "N/A", { align: "center" });
    if (props.trackingCode) {
      doc.fontSize(9).text(`Tracking: ${props.trackingCode}`, { align: "center" });
    }
    doc.moveDown(0.5);

    doc.fontSize(9).text("Deliver to:", { underline: true });
    doc.fontSize(10).text(order.customerName);
    doc.text(order.customerPhone);
    doc.text(order.addressLine);
    doc.text(`${order.thana}, ${order.district}`);
    doc.moveDown(0.5);

    doc.fontSize(9).text("Order:", { underline: true });
    doc.fontSize(10).text(order.orderNumber);
    doc.moveDown(0.5);

    doc.fontSize(12).text(`COD: ${formatTaka(order.codAmountPoisha)}`, { align: "center" });

    return collectBuffer(doc);
  }

  async generateInvoice(order: LabelOrderInput, booking: CourierBooking): Promise<Buffer> {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const props = booking.toProps();

    doc.fontSize(20).text("Queen's Export", { align: "left" });
    doc.fontSize(10).text("Invoice / Packing slip", { align: "left" });
    doc.moveDown();

    doc.fontSize(10).text(`Order: ${order.orderNumber}`);
    doc.text(`Consignment: ${props.consignmentId ?? "N/A"} (${props.courier})`);
    doc.moveDown();

    doc.fontSize(11).text("Customer", { underline: true });
    doc.fontSize(10).text(order.customerName);
    doc.text(order.customerPhone);
    doc.text(order.addressLine);
    doc.text(`${order.thana}, ${order.district}`);
    doc.moveDown();

    doc.fontSize(11).text("Items", { underline: true });
    for (const item of order.items) {
      doc.fontSize(10).text(`${item.sku} (${item.size}) x${item.quantity} — ${formatTaka(item.lineTotalPoisha)}`);
    }
    doc.moveDown();

    doc.fontSize(10).text(`Subtotal: ${formatTaka(order.subtotalPoisha)}`);
    doc.text(`Delivery charge: ${formatTaka(order.deliveryChargePoisha)}`);
    doc.fontSize(12).text(`Total: ${formatTaka(order.totalPoisha)}`);
    doc.fontSize(12).text(`COD to collect: ${formatTaka(order.codAmountPoisha)}`);
    doc.moveDown();

    doc
      .fontSize(8)
      .fillColor("#666666")
      .text(
        `Note: Bangla text (${BANGLA_FONT_NAME}) is not yet embedded in generated PDFs — known limitation, see pdfkit-label-generator.ts.`
      );

    return collectBuffer(doc);
  }
}
