import type { OrderRepository } from "./order.repository";
import type { OrderNumberSequenceRepository } from "./order-number-sequence.repository";

/**
 * specs/coupons.md #6: the one primitive PlaceOrder needs from the Coupons
 * bounded context, participating in Ordering's own transaction — see
 * place-order.ts's docblock for the full judgment-call writeup. Deliberately
 * a narrow, duck-typed interface owned by Ordering's own domain layer
 * (not an import of Coupons' `CouponRepository` port) so Ordering's domain
 * code never depends on Coupons' domain types — only
 * `ordering/infrastructure/pg-ordering-unit-of-work.ts` (an infrastructure
 * file) imports Coupons' `PgCouponRepository` class directly, which
 * structurally satisfies this interface.
 */
export interface CouponRedemptionPort {
  /**
   * Atomically re-checks active/validity-window/usage-limits and, if still
   * valid, increments `coupons.uses_total` and inserts one
   * `coupon_redemptions` row — all in one conditional `UPDATE ...
   * WHERE ...` (zero rows affected = still-invalid/race-lost, handled by
   * the caller as a non-blocking "drop the discount" per
   * specs/coupons.md's Edge cases, not a thrown error) followed by the
   * redemption insert, both inside the caller's already-open transaction.
   */
  tryRedeem(input: {
    readonly couponId: string;
    readonly customerPhone: string;
    readonly orderId: string;
    readonly now: Date;
  }): Promise<boolean>;
}

export interface OrderCreationTransaction {
  readonly orderNumbers: OrderNumberSequenceRepository;
  /** Only `insert`/`findByIdempotencyKey` are meaningful inside this transaction; the full `OrderRepository` shape is reused for convenience (same precedent as InventoryTransaction exposing full repository interfaces). */
  readonly orders: OrderRepository;
  readonly coupons: CouponRedemptionPort;
}

/**
 * Wraps the order-number reservation and the `orders`/`order_items` insert
 * in one database transaction — see place-order.ts's docblock for why this
 * transaction is deliberately separate from Inventory's own
 * `InventoryUnitOfWork.run` (used by `ReserveStock`, which commits
 * independently, earlier in the same request) rather than one shared
 * cross-context transaction. Same shape as `InventoryUnitOfWork`: commits
 * iff `work` resolves, rolls back (including the order-number reservation)
 * if it throws.
 */
export interface OrderingUnitOfWork {
  run<T>(work: (tx: OrderCreationTransaction) => Promise<T>): Promise<T>;
}
