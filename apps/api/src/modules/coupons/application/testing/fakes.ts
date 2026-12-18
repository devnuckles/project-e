import { Coupon, type CouponProps } from "../../domain/coupon.types";
import type { CouponRepository } from "../../domain/ports/coupon.repository";

// Category/Product fakes for Coupons' admin scope_ids validation are not
// duplicated here — tests reuse Catalog's own `FakeCategoryRepository`/
// `FakeProductRepository` (apps/api/.../catalog/application/testing/fakes.ts),
// which already fully implement those ports, exactly the way Ordering's own
// tests reuse Catalog's fakes for GetVariantForOrder.

/** In-memory fake for CouponRepository — faithfully reproduces `tryRedeem`'s atomic conditional UPDATE semantics (same precedent as every other repository fake in this codebase). */
export class FakeCouponRepository implements CouponRepository {
  private readonly byId = new Map<string, Coupon>();
  readonly redemptions: { couponId: string; customerPhone: string; orderId: string; redeemedAt: Date }[] = [];

  seed(coupon: Coupon): void {
    this.byId.set(coupon.id, coupon);
  }

  async findByCode(code: string): Promise<Coupon | null> {
    for (const coupon of this.byId.values()) {
      if (coupon.code === code) return coupon;
    }
    return null;
  }

  async findById(id: string): Promise<Coupon | null> {
    return this.byId.get(id) ?? null;
  }

  async list(): Promise<readonly Coupon[]> {
    return [...this.byId.values()];
  }

  async existsByCode(code: string, excludingId?: string): Promise<boolean> {
    for (const coupon of this.byId.values()) {
      if (coupon.code === code && coupon.id !== excludingId) return true;
    }
    return false;
  }

  async create(coupon: Coupon): Promise<void> {
    this.byId.set(coupon.id, coupon);
  }

  async update(coupon: Coupon): Promise<void> {
    this.byId.set(coupon.id, coupon);
  }

  async countRedemptionsForCustomer(couponId: string, customerPhone: string): Promise<number> {
    return this.redemptions.filter((r) => r.couponId === couponId && r.customerPhone === customerPhone).length;
  }

  async tryRedeem(input: {
    readonly couponId: string;
    readonly customerPhone: string;
    readonly orderId: string;
    readonly now: Date;
  }): Promise<boolean> {
    const coupon = this.byId.get(input.couponId);
    if (!coupon) return false;
    const props = coupon.toProps();
    if (!props.active) return false;
    if (props.validFrom && input.now < props.validFrom) return false;
    if (props.validUntil && input.now > props.validUntil) return false;
    if (props.maxUsesTotal !== null && props.usesTotal >= props.maxUsesTotal) return false;
    if (props.maxUsesPerCustomer !== null) {
      const used = await this.countRedemptionsForCustomer(input.couponId, input.customerPhone);
      if (used >= props.maxUsesPerCustomer) return false;
    }

    this.byId.set(input.couponId, new Coupon({ ...props, usesTotal: props.usesTotal + 1, updatedAt: input.now }));
    this.redemptions.push({
      couponId: input.couponId,
      customerPhone: input.customerPhone,
      orderId: input.orderId,
      redeemedAt: input.now,
    });
    return true;
  }
}

export function buildCoupon(overrides: Partial<CouponProps> & { id: string }): Coupon {
  const now = new Date("2026-01-01T00:00:00Z");
  const defaults: CouponProps = {
    id: overrides.id,
    code: `CODE-${overrides.id}`,
    type: "percent",
    value: 10,
    minOrderPoisha: null,
    maxUsesTotal: null,
    usesTotal: 0,
    maxUsesPerCustomer: null,
    validFrom: null,
    validUntil: null,
    scope: "all",
    scopeIds: [],
    active: true,
    createdBy: "staff-1",
    createdAt: now,
    updatedAt: now,
  };
  return new Coupon({ ...defaults, ...overrides });
}
