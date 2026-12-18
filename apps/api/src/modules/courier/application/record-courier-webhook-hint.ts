import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { COURIER_TOKENS } from "../courier.tokens";
import type { Courier } from "../domain/courier.types";
import type { CourierBookingRepository } from "../domain/ports/courier-booking.repository";
import type { CourierWebhookEventRepository } from "../domain/ports/courier-webhook-event.repository";

export interface RecordCourierWebhookHintInput {
  readonly courier: Courier;
  readonly eventIdOrHash: string;
  readonly consignmentId: string | null;
  readonly payload: Record<string, unknown>;
  readonly now: Date;
}

export interface RecordCourierWebhookHintResult {
  readonly duplicate: boolean;
  readonly unknownConsignment: boolean;
}

/**
 * specs/courier-booking.md #9/#10, Edge cases, test cases 7/8/9. The
 * **only** thing an inbound courier webhook is ever allowed to do: get
 * logged, deduped, and (if it names a consignment we recognise) turned into
 * a "go refresh this order to confirm" dashboard hint. It never writes
 * `OrderStatus` or `CourierBooking.status` directly — that's exclusively
 * `RefreshCourierStatus`'s job (#8), triggered by a human clicking
 * "Refresh status", never by this.
 *
 * Signature/token verification happens in the controller, before this is
 * even called (spec's Security notes: "verification failures are logged
 * and the request rejected" — a request that fails verification never
 * reaches this use case at all, so there's nothing here to additionally
 * reject).
 */
@Injectable()
export class RecordCourierWebhookHint {
  private readonly logger = new Logger(RecordCourierWebhookHint.name);

  constructor(
    @Inject(COURIER_TOKENS.WebhookEventRepository) private readonly webhookEvents: CourierWebhookEventRepository,
    @Inject(COURIER_TOKENS.BookingRepository) private readonly bookings: CourierBookingRepository
  ) {}

  async execute(input: RecordCourierWebhookHintInput): Promise<RecordCourierWebhookHintResult> {
    const existing = await this.webhookEvents.findByCourierAndEventId(input.courier, input.eventIdOrHash);
    if (existing) {
      // Edge cases: "Duplicate webhook delivery ... deduped via the unique
      // event_id_or_hash; processed only once (as a hint)." — nothing more to do.
      return { duplicate: true, unknownConsignment: false };
    }

    const id = randomUUID();
    await this.webhookEvents.insert({
      id,
      courier: input.courier,
      eventIdOrHash: input.eventIdOrHash,
      consignmentId: input.consignmentId,
      payload: input.payload,
      receivedAt: input.now,
    });

    let unknownConsignment = false;
    if (input.consignmentId) {
      const booking = await this.bookings.findByConsignmentId(input.consignmentId);
      if (!booking) {
        unknownConsignment = true;
        // Edge cases: "repeated occurrences raise a monitoring alert
        // (possible misconfiguration or spoofing attempt)" — this build has
        // no paging/alerting integration, so a loud structured log is the
        // honest stand-in (same "stand-in, not a silent no-op" posture as
        // LoggingPathaoGateway/LoggingSteadfastGateway).
        this.logger.warn(
          `${input.courier} webhook named an unknown consignment_id "${input.consignmentId}" — logged and ignored.`
        );
      } else {
        this.logger.log(
          `${input.courier} reports a status update for order ${booking.orderId} — refresh to confirm (hint only, no status change applied).`
        );
      }
    }

    await this.webhookEvents.markProcessed(id);
    return { duplicate: false, unknownConsignment };
  }
}
