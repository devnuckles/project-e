import type { Courier } from "./courier.types";

export interface CourierWebhookEventProps {
  readonly id: string;
  readonly courier: Courier;
  readonly eventIdOrHash: string;
  readonly consignmentId: string | null;
  readonly payload: Record<string, unknown>;
  readonly receivedAt: Date;
  readonly processed: boolean;
}

/**
 * `courier_webhook_events` row wrapper. spec #9: a webhook is a hint, never
 * a fact — this just records that one arrived, deduped via the unique
 * (courier, event_id_or_hash) pair, so it can drive the dashboard's
 * "refresh to confirm" notification. Never used to change order status.
 */
export class CourierWebhookEvent {
  constructor(private readonly props: CourierWebhookEventProps) {}

  get id(): string {
    return this.props.id;
  }

  get courier(): Courier {
    return this.props.courier;
  }

  get consignmentId(): string | null {
    return this.props.consignmentId;
  }

  get processed(): boolean {
    return this.props.processed;
  }

  toProps(): CourierWebhookEventProps {
    return { ...this.props };
  }
}
