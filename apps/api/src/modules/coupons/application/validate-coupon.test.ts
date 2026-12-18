import { describe, expect, it } from "bun:test";
import {
  CouponInactiveError,
  CouponMinOrderNotMetError,
  CouponNotFoundError,
  CouponOutsideValidityWindowError,
  CouponPerCustomerLimitReachedError,
  CouponScopeMismatchError,
  CouponUsageLimitReachedError,
} from "../domain/coupon.errors";
import { FakeCouponRepository, buildCoupon } from "./testing/fakes";
import { ValidateCoupon } from "./validate-coupon";

const now = new Date("2026-06-01T00:00:00Z");
const oneLine = [{ categoryId: "cat-dress", productId: "prod-1", lineTotalPoisha: 100_000 }];

describe("ValidateCoupon", () => {
  function setup() {
    const coupons = new FakeCouponRepository();
    const validateCoupon = new ValidateCoupon(coupons);
    return { coupons, validateCoupon };
  }

  it("test case 1: a 10% coupon with no minimum applied to a ৳1,000 cart → ৳100 discount", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10", type: "percent", value: 10 }));

    const result = await validateCoupon.execute({
      code: "save10",
      lines: oneLine,
      subtotalPoisha: 100_000,
      now,
    });

    expect(result.coupon.code).toBe("SAVE10");
    expect(result.discountPoisha).toBe(10_000);
  });

  it("test case 2: a fixed ৳200 coupon applied to a ৳150 scoped subtotal caps at ৳150, not ৳200", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(
      buildCoupon({ id: "c1", code: "FLAT200", type: "fixed", value: 20_000, scope: "category", scopeIds: ["cat-dress"] })
    );

    const result = await validateCoupon.execute({
      code: "FLAT200",
      lines: [{ categoryId: "cat-dress", productId: "prod-1", lineTotalPoisha: 15_000 }],
      subtotalPoisha: 15_000,
      now,
    });

    expect(result.discountPoisha).toBe(15_000);
  });

  it("test case 3: a coupon with validUntil in the past is rejected with an expiry-specific message", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "EXPIRED", validUntil: new Date("2026-01-01T00:00:00Z") }));

    await expect(
      validateCoupon.execute({ code: "EXPIRED", lines: oneLine, subtotalPoisha: 100_000, now })
    ).rejects.toThrow(CouponOutsideValidityWindowError);
  });

  it("rejects a coupon not yet in its validity window", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "FUTURE", validFrom: new Date("2027-01-01T00:00:00Z") }));

    await expect(
      validateCoupon.execute({ code: "FUTURE", lines: oneLine, subtotalPoisha: 100_000, now })
    ).rejects.toThrow(CouponOutsideValidityWindowError);
  });

  it("test case 4: min_order_poisha of ৳2,000 against a ৳1,500 cart is rejected with a minimum-order-specific message", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "MIN2000", minOrderPoisha: 200_000 }));

    await expect(
      validateCoupon.execute({ code: "MIN2000", lines: oneLine, subtotalPoisha: 150_000, now })
    ).rejects.toThrow(CouponMinOrderNotMetError);
  });

  it("test case 5: a coupon scoped to category X against a cart containing only category Y is rejected with a scope-specific message", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "CATX", scope: "category", scopeIds: ["cat-x"] }));

    await expect(
      validateCoupon.execute({
        code: "CATX",
        lines: [{ categoryId: "cat-y", productId: "prod-1", lineTotalPoisha: 100_000 }],
        subtotalPoisha: 100_000,
        now,
      })
    ).rejects.toThrow(CouponScopeMismatchError);
  });

  it("test case 6: max_uses_total already reached is rejected with a usage-limit message", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "ONEUSE", maxUsesTotal: 1, usesTotal: 1 }));

    await expect(
      validateCoupon.execute({ code: "ONEUSE", lines: oneLine, subtotalPoisha: 100_000, now })
    ).rejects.toThrow(CouponUsageLimitReachedError);
  });

  it("test case 7: max_uses_per_customer of 1 rejects a phone that's already redeemed it once", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "ONCE", maxUsesPerCustomer: 1 }));
    await coupons.tryRedeem({ couponId: "c1", customerPhone: "+8801712345678", orderId: "order-1", now });

    await expect(
      validateCoupon.execute({
        code: "ONCE",
        lines: oneLine,
        subtotalPoisha: 100_000,
        customerPhone: "+8801712345678",
        now,
      })
    ).rejects.toThrow(CouponPerCustomerLimitReachedError);
  });

  it("skips the per-customer check when no phone is supplied (quote-time preview without a phone yet)", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "ONCE", maxUsesPerCustomer: 1 }));
    await coupons.tryRedeem({ couponId: "c1", customerPhone: "+8801712345678", orderId: "order-1", now });

    const result = await validateCoupon.execute({ code: "ONCE", lines: oneLine, subtotalPoisha: 100_000, now });
    expect(result.coupon.code).toBe("ONCE");
  });

  it("test case 8: a deactivated coupon is rejected", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "OFF", active: false }));

    await expect(
      validateCoupon.execute({ code: "OFF", lines: oneLine, subtotalPoisha: 100_000, now })
    ).rejects.toThrow(CouponInactiveError);
  });

  it("test case 9: mixed case and surrounding whitespace still resolve to the same coupon", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10", type: "percent", value: 10 }));

    const result = await validateCoupon.execute({ code: " Save10 ", lines: oneLine, subtotalPoisha: 100_000, now });
    expect(result.coupon.code).toBe("SAVE10");
  });

  it("rejects an unknown code", async () => {
    const { validateCoupon } = setup();
    await expect(
      validateCoupon.execute({ code: "GHOST", lines: oneLine, subtotalPoisha: 100_000, now })
    ).rejects.toThrow(CouponNotFoundError);
  });

  it("scope 'all' always matches, regardless of cart contents", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "ALLCART", type: "percent", value: 5, scope: "all" }));

    const result = await validateCoupon.execute({
      code: "ALLCART",
      lines: [{ categoryId: "anything", productId: "anything", lineTotalPoisha: 100_000 }],
      subtotalPoisha: 100_000,
      now,
    });
    expect(result.discountPoisha).toBe(5000);
  });

  it("never discounts more than the order's own subtotal", async () => {
    const { coupons, validateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "HUGE", type: "fixed", value: 1_000_000, scope: "all" }));

    const result = await validateCoupon.execute({ code: "HUGE", lines: oneLine, subtotalPoisha: 100_000, now });
    expect(result.discountPoisha).toBe(100_000);
  });
});
