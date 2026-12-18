import { describe, expect, it } from "bun:test";
import { GetVariantForOrder } from "../../catalog/application/get-variant-for-order";
import { FakeProductRepository, FakeProductVariantRepository, buildProduct, buildVariant } from "../../catalog/application/testing/fakes";
import { FakeCouponRepository, buildCoupon } from "../../coupons/application/testing/fakes";
import { ValidateCoupon } from "../../coupons/application/validate-coupon";
import { RateLimitedError, UnsupportedDeliveryZoneError } from "../domain/ordering.errors";
import { GetCheckoutQuote } from "./get-checkout-quote";
import { FakeDeliveryZoneRepository, FakeShippingSettingsRepository, buildOrderingConfig } from "./testing/fakes";

describe("GetCheckoutQuote", () => {
  function setup(rateLimiterAllows = true) {
    const deliveryZones = new FakeDeliveryZoneRepository();
    deliveryZones.seed({
      id: "zone-1",
      district: "Dhaka",
      thana: "Dhanmondi",
      zoneName: "Dhaka Metro",
      chargeType: "fixed",
      deliveryChargePoisha: 7000,
      perKgBasePoisha: null,
      perKgRatePoisha: null,
      codEnabled: true,
      advanceRequired: false,
    });
    const shippingSettings = new FakeShippingSettingsRepository();
    const config = buildOrderingConfig();

    const products = new FakeProductRepository();
    const variants = new FakeProductVariantRepository();
    products.seed(buildProduct({ id: "p1", status: "published", categoryId: "cat-1" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1", sku: "SKU-1", pricePoisha: 100_000, active: true }));
    const getVariantForOrder = new GetVariantForOrder(variants, products);

    const coupons = new FakeCouponRepository();
    const validateCoupon = new ValidateCoupon(coupons);

    const getCheckoutQuote = new GetCheckoutQuote(
      deliveryZones,
      shippingSettings,
      { consume: async () => rateLimiterAllows, reset: async () => {} },
      config,
      getVariantForOrder,
      validateCoupon
    );
    return { getCheckoutQuote, deliveryZones, shippingSettings, coupons, products, variants };
  }

  const oneLine = [{ variantId: "v1", quantity: 2 }];

  it("returns delivery charge, charge type and subtotal for a known zone (test case for #5/#5a)", async () => {
    const { getCheckoutQuote } = setup();
    const quote = await getCheckoutQuote.execute({
      district: "Dhaka",
      thana: "Dhanmondi",
      lines: oneLine,
      ip: "1.2.3.4",
      now: new Date(),
    });
    expect(quote.zone.zoneName).toBe("Dhaka Metro");
    expect(quote.chargeType).toBe("fixed");
    expect(quote.deliveryChargePoisha).toBe(7000);
    expect(quote.subtotalPoisha).toBe(200_000);
    expect(quote.coupon).toBeNull();
    expect(quote.couponRejectionReason).toBeNull();
  });

  it("matches district/thana case-insensitively", async () => {
    const { getCheckoutQuote } = setup();
    const quote = await getCheckoutQuote.execute({
      district: "dhaka",
      thana: "DHANMONDI",
      lines: oneLine,
      ip: "1.2.3.4",
      now: new Date(),
    });
    expect(quote.zone.zoneName).toBe("Dhaka Metro");
  });

  it("test case 10: an unknown district/thana is rejected", async () => {
    const { getCheckoutQuote } = setup();
    await expect(
      getCheckoutQuote.execute({ district: "Nowhere", thana: "Nowhere Sadar", lines: oneLine, ip: "1.2.3.4", now: new Date() })
    ).rejects.toThrow(UnsupportedDeliveryZoneError);
  });

  it("is rate limited per IP", async () => {
    const { getCheckoutQuote } = setup(false);
    await expect(
      getCheckoutQuote.execute({ district: "Dhaka", thana: "Dhanmondi", lines: oneLine, ip: "1.2.3.4", now: new Date() })
    ).rejects.toThrow(RateLimitedError);
  });

  it("computes a per_kg zone's charge from the cart's total shippable weight", async () => {
    const { getCheckoutQuote, deliveryZones, variants } = setup();
    deliveryZones.seed({
      id: "zone-2",
      district: "Khulna",
      thana: "Khulna Sadar",
      zoneName: "Outside Dhaka",
      chargeType: "per_kg",
      deliveryChargePoisha: 0,
      perKgBasePoisha: 6000,
      perKgRatePoisha: 3000,
      codEnabled: true,
      advanceRequired: false,
    });
    variants.seed(buildVariant({ id: "v-heavy", productId: "p1", sku: "SKU-HEAVY", pricePoisha: 50_000, active: true }));
    // v-heavy has no product-level shippingWeightGrams override → falls back to the 400g default, × qty 3 = 1200g.
    const quote = await getCheckoutQuote.execute({
      district: "Khulna",
      thana: "Khulna Sadar",
      lines: [{ variantId: "v-heavy", quantity: 3 }],
      ip: "1.2.3.4",
      now: new Date(),
    });
    expect(quote.chargeType).toBe("per_kg");
    expect(quote.deliveryChargePoisha).toBe(6000 + 3000 * 1); // 1.2kg → ceil(1.2)-1 = 1 extra kg-unit
  });

  it("a free-shipping threshold overrides the computed charge to 0", async () => {
    const { getCheckoutQuote, shippingSettings } = setup();
    await shippingSettings.update({ freeShippingThresholdPoisha: 100_000 });
    const quote = await getCheckoutQuote.execute({
      district: "Dhaka",
      thana: "Dhanmondi",
      lines: oneLine, // subtotal 200_000 >= threshold
      ip: "1.2.3.4",
      now: new Date(),
    });
    expect(quote.deliveryChargePoisha).toBe(0);
  });

  it("returns the computed discount for a valid coupon code", async () => {
    const { getCheckoutQuote, coupons } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10", type: "percent", value: 10 }));
    const quote = await getCheckoutQuote.execute({
      district: "Dhaka",
      thana: "Dhanmondi",
      lines: oneLine,
      couponCode: "save10",
      ip: "1.2.3.4",
      now: new Date(),
    });
    expect(quote.coupon).toEqual({ code: "SAVE10", discountPoisha: 20_000 });
    expect(quote.couponRejectionReason).toBeNull();
  });

  it("returns a specific rejection reason for an invalid coupon code, without blocking the quote", async () => {
    const { getCheckoutQuote } = setup();
    const quote = await getCheckoutQuote.execute({
      district: "Dhaka",
      thana: "Dhanmondi",
      lines: oneLine,
      couponCode: "NOPE",
      ip: "1.2.3.4",
      now: new Date(),
    });
    expect(quote.coupon).toBeNull();
    expect(quote.couponRejectionReason).toBe("Coupon code not found.");
    expect(quote.deliveryChargePoisha).toBe(7000); // the rest of the quote still succeeds
  });
});
