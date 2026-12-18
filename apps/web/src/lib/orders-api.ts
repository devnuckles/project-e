import { apiFetch } from "./api-client";

/**
 * Public, unauthenticated order-tracking client — GET /orders/:order_number?phone=
 * (apps/api/src/modules/ordering/interface/orders.controller.ts). Types here
 * mirror `OrderResponse` from ordering-read-models.ts exactly (same
 * Date-narrowed-to-`string` convention as catalog-api.ts, since it travels
 * as JSON). This is the ownership-gated confirmation/tracking lookup from
 * specs/checkout.md — the server returns the identical "not found" error
 * whether the order number doesn't exist or the phone doesn't match it, so
 * this client never gets (and must never fabricate) a way to tell those
 * apart. There is no delivery-estimate or policy-link field in this
 * response — ordering-read-models.ts's own docblock says those two are
 * frontend-rendered static content, not something the API provides.
 */

export type OrderStatus =
  | "pending_confirmation"
  | "confirmed"
  | "packed"
  | "dispatched"
  | "delivered"
  | "cancelled"
  | "refused"
  | "exchange";

export type OrderSource = "website" | "messenger" | "whatsapp" | "instagram" | "ai_agent" | "staff";

export type PaymentMethod = "cod" | "online" | "advance_cod";

export type PaymentStatus = "unpaid" | "advance_paid" | "paid" | "failed";

export type RiskFlag =
  | "duplicate_order"
  | "blocklisted_phone"
  | "incomplete_address"
  | "first_time_high_value_order_outside_dhaka";

export interface OrderItemResponse {
  readonly sku: string;
  readonly size: string;
  readonly quantity: number;
  readonly unitPricePoisha: number;
  readonly lineTotalPoisha: number;
}

export interface OrderResponse {
  readonly orderNumber: string;
  readonly status: OrderStatus;
  readonly source: OrderSource;
  readonly aiDraft: boolean;
  readonly customerName: string;
  readonly customerPhone: string;
  readonly addressLine: string;
  readonly district: string;
  readonly thana: string;
  readonly deliveryZone: string;
  readonly items: readonly OrderItemResponse[];
  readonly subtotalPoisha: number;
  readonly deliveryChargePoisha: number;
  readonly totalPoisha: number;
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly advancePaidPoisha: number;
  readonly riskFlags: readonly RiskFlag[];
  readonly createdAt: string;
}

export async function fetchOrderForTracking(orderNumber: string, phone: string): Promise<OrderResponse> {
  const params = new URLSearchParams({ phone });
  return apiFetch<OrderResponse>(`/orders/${encodeURIComponent(orderNumber)}?${params.toString()}`);
}
