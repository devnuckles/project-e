/**
 * AGENTS.md's non-negotiable status flow: Pending confirmation → Confirmed →
 * Packed → Dispatched → Delivered, exits Cancelled/Refused/Exchange. Nothing
 * is packed before confirmed. Ordering only ever writes
 * `pending_confirmation` (on create), `confirmed` (ConfirmOrder) and
 * `cancelled` (CancelOrder/ConfirmationTimeoutWorker) — `packed` onward
 * belongs to a future courier-booking/fulfilment feature
 * (specs/courier-booking.md), `refused`/`exchange` to post-dispatch R2 flows
 * — but the column's CHECK constraint (migration) allows the full set so
 * those features don't need a destructive migration later.
 */
export const ORDER_STATUSES = [
  "pending_confirmation",
  "confirmed",
  "packed",
  "dispatched",
  "delivered",
  "cancelled",
  "refused",
  "exchange",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** specs/checkout.md #10/#16 and specs/ai-agent-guardrails.md. */
export const ORDER_SOURCES = ["website", "messenger", "whatsapp", "instagram", "ai_agent", "staff"] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

/** specs/checkout.md "Data and API". */
export const PAYMENT_METHODS = ["cod", "online", "advance_cod"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["unpaid", "advance_paid", "paid", "failed"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** specs/checkout.md #10/#24. Blocklist lookup itself belongs to the Customers bounded context — see CustomersBackedPhoneBlocklist. */
export const RISK_FLAGS = [
  "duplicate_order",
  "blocklisted_phone",
  "incomplete_address",
  "first_time_high_value_order_outside_dhaka",
] as const;
export type RiskFlag = (typeof RISK_FLAGS)[number];

/** One line the customer asked to buy — qty only; price/sku/size are always recomputed server-side (checkout.md's Edge cases). */
export interface OrderLineRequest {
  readonly variantId: string;
  readonly quantity: number;
}

/** specs/checkout.md #5a: a zone's charge is computed one of three ways. */
export const DELIVERY_ZONE_CHARGE_TYPES = ["fixed", "free", "per_kg"] as const;
export type DeliveryZoneChargeType = (typeof DELIVERY_ZONE_CHARGE_TYPES)[number];

/** specs/checkout.md #4/#5/#6/#5a reference data — see delivery-zone.repository.ts's docblock for scope. */
export interface DeliveryZone {
  readonly id: string;
  readonly district: string;
  readonly thana: string;
  readonly zoneName: string;
  readonly chargeType: DeliveryZoneChargeType;
  /** Flat charge when chargeType === 'fixed'. Ignored (but still stored) for 'free'/'per_kg' zones. */
  readonly deliveryChargePoisha: number;
  /** Only meaningful when chargeType === 'per_kg'. */
  readonly perKgBasePoisha: number | null;
  /** Only meaningful when chargeType === 'per_kg'. */
  readonly perKgRatePoisha: number | null;
  readonly codEnabled: boolean;
  readonly advanceRequired: boolean;
}

/** specs/checkout.md #5a: the single store-wide shipping settings row. */
export interface ShippingSettings {
  readonly freeShippingThresholdPoisha: number | null;
}
