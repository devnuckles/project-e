import type { Pool, QueryResultRow } from "pg";
import { CourierWebhookEvent, type CourierWebhookEventProps } from "../domain/courier-webhook-event.entity";
import type { Courier } from "../domain/courier.types";
import type {
  CourierWebhookEventRepository,
  InsertCourierWebhookEventInput,
} from "../domain/ports/courier-webhook-event.repository";

interface CourierWebhookEventRow extends QueryResultRow {
  id: string;
  courier: Courier;
  event_id_or_hash: string;
  consignment_id: string | null;
  payload: Record<string, unknown>;
  received_at: Date;
  processed: boolean;
}

/** specs/courier-booking.md "Data and API": courier_webhook_events. */
export class PgCourierWebhookEventRepository implements CourierWebhookEventRepository {
  constructor(private readonly db: Pool) {}

  async findByCourierAndEventId(courier: Courier, eventIdOrHash: string): Promise<CourierWebhookEvent | null> {
    const result = await this.db.query<CourierWebhookEventRow>(
      "SELECT * FROM courier_webhook_events WHERE courier = $1 AND event_id_or_hash = $2",
      [courier, eventIdOrHash]
    );
    const row = result.rows[0];
    return row ? new CourierWebhookEvent(toProps(row)) : null;
  }

  async insert(input: InsertCourierWebhookEventInput): Promise<void> {
    await this.db.query(
      `INSERT INTO courier_webhook_events (id, courier, event_id_or_hash, consignment_id, payload, received_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [input.id, input.courier, input.eventIdOrHash, input.consignmentId, JSON.stringify(input.payload), input.receivedAt]
    );
  }

  async markProcessed(id: string): Promise<void> {
    await this.db.query("UPDATE courier_webhook_events SET processed = true WHERE id = $1", [id]);
  }
}

function toProps(row: CourierWebhookEventRow): CourierWebhookEventProps {
  return {
    id: row.id,
    courier: row.courier,
    eventIdOrHash: row.event_id_or_hash,
    consignmentId: row.consignment_id,
    payload: row.payload,
    receivedAt: row.received_at,
    processed: row.processed,
  };
}
