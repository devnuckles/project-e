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
  readonly couponCode: string | null;
  readonly discountPoisha: number;
  readonly riskFlags: readonly RiskFlag[];
  readonly createdAt: string;
}

export async function fetchOrderForTracking(orderNumber: string, phone: string): Promise<OrderResponse> {
  const params = new URLSearchParams({ phone });
  return apiFetch<OrderResponse>(`/orders/${encodeURIComponent(orderNumber)}?${params.toString()}`);
}

// --- Checkout (specs/checkout.md) ---------------------------------------

export interface CheckoutLineInput {
  readonly variantId: string;
  readonly quantity: number;
}

export type DeliveryZoneChargeType = "fixed" | "free" | "per_kg";

/** Mirrors apps/api's `DeliveryZone` (ordering/domain/ordering.types.ts) — same JSON-travels-camelCase convention as OrderResponse above. */
export interface DeliveryZone {
  readonly id: string;
  readonly district: string;
  readonly thana: string;
  readonly zoneName: string;
  readonly chargeType: DeliveryZoneChargeType;
  readonly deliveryChargePoisha: number;
  readonly perKgBasePoisha: number | null;
  readonly perKgRatePoisha: number | null;
  readonly codEnabled: boolean;
  readonly advanceRequired: boolean;
}

/** Mirrors `GetCheckoutQuoteResult` (ordering/application/get-checkout-quote.ts). */
export interface CheckoutQuote {
  readonly zone: DeliveryZone;
  readonly chargeType: DeliveryZoneChargeType;
  readonly deliveryChargePoisha: number;
  readonly subtotalPoisha: number;
  readonly coupon: { readonly code: string; readonly discountPoisha: number } | null;
  readonly couponRejectionReason: string | null;
}

export interface CheckoutQuoteInput {
  readonly district: string;
  readonly thana: string;
  readonly lines: readonly CheckoutLineInput[];
  readonly couponCode?: string;
  readonly phone?: string;
}

export async function fetchCheckoutQuote(input: CheckoutQuoteInput): Promise<CheckoutQuote> {
  return apiFetch<CheckoutQuote>("/checkout/quote", { method: "POST", body: input });
}

export interface PlaceOrderInput {
  readonly customerName: string;
  readonly customerPhone: string;
  readonly addressLine: string;
  readonly district: string;
  readonly thana: string;
  readonly lines: readonly CheckoutLineInput[];
  readonly paymentMethod: PaymentMethod;
  readonly consentTermsAccepted: boolean;
  readonly consentMarketingAccepted?: boolean;
  readonly couponCode?: string;
}

/**
 * POST /checkout/order — requires the `Idempotency-Key` header (specs/checkout.md
 * #8); the caller generates one key per checkout attempt and reuses it on
 * retry so a double submit/network retry never creates a second order.
 * `accessToken` is optional: a signed-in customer's token is forwarded so the
 * order links to their account, but guest checkout (no token) is the default.
 */
export async function placeOrder(
  input: PlaceOrderInput,
  idempotencyKey: string,
  accessToken?: string | null
): Promise<OrderResponse> {
  return apiFetch<OrderResponse>("/checkout/order", {
    method: "POST",
    body: input,
    accessToken,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}
