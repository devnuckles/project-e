import { randomUUID } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import type { CourierBookingInput, CourierBookResult, CourierGateway, CourierStatusResult } from "../domain/ports/courier-gateway";

/**
 * Stand-in until real Pathao Merchant API credentials exist (specs/
 * courier-booking.md "Judgment calls locked in for this build" — same
 * precedent as `UnverifiedPaymentGateway`/`LoggingSmsGateway`/
 * `LoggingMediaStorage`).
 *
 * Unlike `UnverifiedPaymentGateway` (which fails closed because real money
 * is at stake and a fake "verified" payment would be a serious bug), this
 * **simulates success**: it generates an obviously-fake consignment id and
 * returns a success result, so the rest of the flow (status refresh,
 * labels, retry logic, the admin UI) is fully exercisable end-to-end in
 * dev/tests without real Pathao credentials. Swapping in a real HTTP
 * client later is a one-line change in `courier.module.ts`.
 */
@Injectable()
export class LoggingPathaoGateway implements CourierGateway {
  private readonly logger = new Logger(LoggingPathaoGateway.name);

  async book(input: CourierBookingInput): Promise<CourierBookResult> {
    const consignmentId = `FAKE-PATHAO-${randomUUID()}`;
    this.logger.warn(
      `Pathao not configured — a fake consignment ${consignmentId} was created for order ${input.orderNumber}. No real Pathao API call was made.`
    );
    return { consignmentId, trackingCode: consignmentId, status: "booked" };
  }

  async refreshStatus(consignmentId: string): Promise<CourierStatusResult> {
    this.logger.warn(`Pathao not configured — simulating a status refresh for ${consignmentId}. No real Pathao API call was made.`);
    return { status: "in_transit", checkedAt: new Date() };
  }
}
