import type { Coupon } from "../coupon.types";

/**
 * specs/coupons.md. Bound either to the pool (standalone reads/admin CRUD —
 * ValidateCoupon, ListCoupons, CreateCoupon, UpdateCoupon) or to a
 * transaction's PoolClient (inside Ordering's own `OrderingUnitOfWork.run`,
 * for `tryRedeem` only — see ordering's `CouponRedemptionPort`'s docblock
 * for why that's a separately-constructed instance rather than this same
 * DI-provided one) — same `Pool | PoolClient` duck-typing precedent as
 * every other repository in this codebase.
 */
export interface CouponRepository {
  findByCode(code: string): Promise<Coupon | null>;
  findById(id: string): Promise<Coupon | null>;
  /** specs/coupons.md #9: list with live usage count — `usesTotal` on the entity already is that count. */
  list(): Promise<readonly Coupon[]>;
  existsByCode(code: string, excludingId?: string): Promise<boolean>;
  create(coupon: Coupon): Promise<void>;
  /** Full save of every editable field except `usesTotal` (owned by `tryRedeem` only). */
  update(coupon: Coupon): Promise<void>;
  /** specs/coupons.md #3's last check, backed by `coupon_redemptions` (no scan of `orders`). */
  countRedemptionsForCustomer(couponId: string, customerPhone: string): Promise<number>;

  /**
   * specs/coupons.md #6: the atomic conditional UPDATE + redemption insert.
   * Re-checks `active`/validity-window/`max_uses_total`/
   * `max_uses_per_customer` in one `UPDATE ... WHERE ...` (the parts of
   * #3's validation that can genuinely race between quote and order
   * creation, or because an Owner edited the coupon mid-request) —
   * scope/min-order are *not* re-checked here because they're a function of
   * the cart/coupon definition already fixed earlier in the same request
   * (see ValidateCoupon, called again just before this), not something a
   * concurrent request can invalidate. Returns false (zero rows affected)
   * instead of throwing — the caller (PlaceOrder) treats that as "drop the
   * discount, place the order at full price" per specs/coupons.md's Edge
   * cases, never as a reason to fail the whole order.
   */
  tryRedeem(input: {
    readonly couponId: string;
    readonly customerPhone: string;
    readonly orderId: string;
    readonly now: Date;
  }): Promise<boolean>;
}
