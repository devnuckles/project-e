import type { OrderWithItems } from "../domain/ports/order.repository";
import type { OrderSource, OrderStatus, PaymentMethod, PaymentStatus, RiskFlag } from "../domain/ordering.types";

export interface OrderItemResponse {
  readonly sku: string;
  readonly size: string;
  readonly quantity: number;
  readonly unitPricePoisha: number;
  readonly lineTotalPoisha: number;
}

/**
 * The customer-facing shape both `POST /checkout/order` and
 * `GET /orders/:order_number` return — checkout.md #12's "confirmation
 * page: order number, items, total, delivery estimate, policy link"
 * mentions two fields (a delivery estimate, a policy link) this backend
 * has no data source for (no ETA table, no CMS-managed policy URL exist
 * anywhere in this spec's "Data and API"); those are frontend-rendered
 * static/templated content, not something this response fabricates.
 */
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
  /** specs/checkout.md #18/specs/coupons.md: nullable, the coupon applied at order-creation time (frozen, never retroactively changed by a later coupon edit). */
  readonly couponCode: string | null;
  /** 0 when no coupon applied. */
  readonly discountPoisha: number;
  readonly totalPoisha: number;
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly advancePaidPoisha: number;
  readonly riskFlags: readonly RiskFlag[];
  readonly createdAt: string;
}

export function toOrderResponse(withItems: OrderWithItems): OrderResponse {
  const order = withItems.order.toProps();
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    source: order.source,
    aiDraft: order.aiDraft,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    addressLine: order.addressLine,
    district: order.district,
    thana: order.thana,
    deliveryZone: order.deliveryZone,
    items: withItems.items.map((item) => {
      const props = item.toProps();
      return {
        sku: props.sku,
        size: props.size,
        quantity: props.quantity,
        unitPricePoisha: props.unitPricePoisha,
        lineTotalPoisha: props.lineTotalPoisha,
      };
    }),
    subtotalPoisha: order.subtotalPoisha,
    deliveryChargePoisha: order.deliveryChargePoisha,
    couponCode: order.couponCode,
    discountPoisha: order.discountPoisha,
    totalPoisha: order.totalPoisha,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    advancePaidPoisha: order.advancePaidPoisha,
    riskFlags: order.riskFlags,
    createdAt: order.createdAt.toISOString(),
  };
}

/**
 * specs/order-management.md "Data and API": the admin-facing shape for
 * `GET /admin/orders` and `GET /admin/orders/:id` — everything `OrderResponse`
 * has (the customer-facing tracking shape, left unmodified) plus `id` (so the
 * detail/confirm/cancel routes have something to address) and
 * `cancelledReason` (shown on the detail screen when present) — the two
 * fields `OrderResponse` deliberately omits for the customer-facing endpoint.
 */
export interface AdminOrderResponse extends OrderResponse {
  readonly id: string;
  readonly cancelledReason: string | null;
}

export function toAdminOrderResponse(withItems: OrderWithItems): AdminOrderResponse {
  return {
    ...toOrderResponse(withItems),
    id: withItems.order.id,
    cancelledReason: withItems.order.toProps().cancelledReason,
  };
}
