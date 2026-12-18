import type { CourierWebhookEvent } from "../courier-webhook-event.entity";
import type { Courier } from "../courier.types";

export interface InsertCourierWebhookEventInput {
  readonly id: string;
  readonly courier: Courier;
  readonly eventIdOrHash: string;
  readonly consignmentId: string | null;
  readonly payload: Record<string, unknown>;
  readonly receivedAt: Date;
}

/**
 * specs/courier-booking.md #9/#10, Edge cases "Duplicate webhook delivery":
 * dedupe key is the unique (courier, event_id_or_hash) pair.
 */
export interface CourierWebhookEventRepository {
  findByCourierAndEventId(courier: Courier, eventIdOrHash: string): Promise<CourierWebhookEvent | null>;
  insert(input: InsertCourierWebhookEventInput): Promise<void>;
  markProcessed(id: string): Promise<void>;
}
