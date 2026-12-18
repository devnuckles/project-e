import { randomUUID } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import type { CourierBookingInput, CourierBookResult, CourierGateway, CourierStatusResult } from "../domain/ports/courier-gateway";

/**
 * Stand-in until real Steadfast Courier API credentials exist — see
 * `LoggingPathaoGateway`'s docblock for the full reasoning (same
 * "simulate success, log loudly" posture, not a fail-closed stand-in like
 * `UnverifiedPaymentGateway`, because no real money moves through this
 * adapter itself).
 */
@Injectable()
export class LoggingSteadfastGateway implements CourierGateway {
  private readonly logger = new Logger(LoggingSteadfastGateway.name);

  async book(input: CourierBookingInput): Promise<CourierBookResult> {
    const consignmentId = `FAKE-STEADFAST-${randomUUID()}`;
    this.logger.warn(
      `Steadfast not configured — a fake consignment ${consignmentId} was created for order ${input.orderNumber}. No real Steadfast API call was made.`
    );
    return { consignmentId, trackingCode: consignmentId, status: "booked" };
  }

  async refreshStatus(consignmentId: string): Promise<CourierStatusResult> {
    this.logger.warn(
      `Steadfast not configured — simulating a status refresh for ${consignmentId}. No real Steadfast API call was made.`
    );
    return { status: "in_transit", checkedAt: new Date() };
  }
}
