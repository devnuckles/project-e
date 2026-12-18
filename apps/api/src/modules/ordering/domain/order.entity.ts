import { Money } from "../../shared/domain/money";
import type { OrderSource, OrderStatus, PaymentMethod, PaymentStatus, RiskFlag } from "./ordering.types";

export interface OrderProps {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: OrderStatus;
  readonly source: OrderSource;
  readonly idempotencyKey: string;
  readonly aiDraft: boolean;
  readonly customerName: string;
  readonly customerPhone: string;
  readonly addressLine: string;
  readonly district: string;
  readonly thana: string;
  readonly deliveryZone: string;
  readonly deliveryChargePoisha: number;
  /** specs/checkout.md #18/specs/coupons.md: nullable, uppercased code of the coupon applied at order-creation time. Frozen on the row — later edits/deactivation of the coupon never retroactively change this (coupons.md #8). */
  readonly couponCode: string | null;
  /** 0 when no coupon applied. Subtracted from subtotalPoisha before deliveryChargePoisha is added to reach totalPoisha (checkout.md #18). */
  readonly discountPoisha: number;
  readonly subtotalPoisha: number;
  readonly totalPoisha: number;
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly advancePaidPoisha: number;
  readonly paymentGatewaySessionKey: string | null;
  readonly consentTermsAt: Date;
  readonly consentMarketingAt: Date | null;
  readonly riskFlags: readonly RiskFlag[];
  readonly cancelledReason: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Order aggregate root (specs/checkout.md). Status/payment-status
 * transitions are never mutated on this object directly — they're owned by
 * `OrderRepository.transitionStatus`/`transitionPaymentStatus`'s conditional
 * `WHERE status = :from` update (the optimistic-concurrency guard
 * ConfirmOrder/CancelOrder/the timeout worker race against), mirroring how
 * Inventory's `VariantStock.tryReserve` is a repository method, not an
 * entity method, for the same reason: the guard has to be enforced at the
 * database row-lock level, not in an in-memory object a caller could read
 * stale and then "transition" without re-checking.
 */
export class Order {
  constructor(private readonly props: OrderProps) {}

  get id(): string {
    return this.props.id;
  }

  get orderNumber(): string {
    return this.props.orderNumber;
  }

  get status(): OrderStatus {
    return this.props.status;
  }

  get customerPhone(): string {
    return this.props.customerPhone;
  }

  get district(): string {
    return this.props.district;
  }

  get paymentMethod(): PaymentMethod {
    return this.props.paymentMethod;
  }

  get paymentStatus(): PaymentStatus {
    return this.props.paymentStatus;
  }

  get deliveryChargePoisha(): number {
    return this.props.deliveryChargePoisha;
  }

  get total(): Money {
    return Money.fromPoisha(this.props.totalPoisha);
  }

  /** The amount a payment-gateway session for this order must collect: the full total for "online", only the delivery charge for "advance_cod". */
  get payableAmountForGateway(): Money {
    return this.props.paymentMethod === "advance_cod"
      ? Money.fromPoisha(this.props.deliveryChargePoisha)
      : Money.fromPoisha(this.props.totalPoisha);
  }

  toProps(): OrderProps {
    return { ...this.props };
  }
}
