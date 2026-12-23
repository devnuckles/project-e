import { describe, expect, it } from "bun:test";
import { GetVariantForOrder } from "../../catalog/application/get-variant-for-order";
import {
  FakeProductRepository,
  FakeProductVariantRepository,
  buildProduct,
  buildVariant,
} from "../../catalog/application/testing/fakes";
import { FakeCouponRepository, buildCoupon } from "../../coupons/application/testing/fakes";
import { ValidateCoupon } from "../../coupons/application/validate-coupon";
import { FakeSmsGateway } from "../../identity/application/testing/fakes";
import { ReleaseStock } from "../../inventory/application/release-stock";
import { ReserveStock } from "../../inventory/application/reserve-stock";
import {
  FakeInventoryUnitOfWork,
  FakeStockLedgerRepository,
  FakeVariantIdentityReader,
  FakeVariantStockRepository,
  buildVariantStock,
} from "../../inventory/application/testing/fakes";
import { SoldOutError } from "../../inventory/domain/inventory.errors";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import { GetStoreSettings } from "../../store-settings/application/get-store-settings";
import { FakeMessageTemplateRepository, FakeStoreSettingsRepository } from "../../store-settings/application/testing/fakes";
import { Order } from "../domain/order.entity";
import { OrderItem } from "../domain/order-item.entity";
import {
  AdvancePaymentRequiredError,
  CodNotAvailableError,
  ConsentRequiredError,
  RateLimitedError,
  UnsupportedDeliveryZoneError,
  VariantNotPurchasableError,
} from "../domain/ordering.errors";
import { FeatureDisabledDomainError } from "../../shared/domain/domain-error";
import {
  FakeDeliveryZoneRepository,
  FakeFeatureFlagReader,
  FakeOrderNumberSequenceRepository,
  FakeOrderRepository,
  FakeOrderingUnitOfWork,
  FakePhoneBlocklist,
  FakeShippingSettingsRepository,
  buildOrderingConfig,
} from "./testing/fakes";
import { NotifyOrderEvent } from "./notify-order-event";
import { PlaceOrder } from "./place-order";

/**
 * Like reserve-stock.test.ts (Inventory), the "race" test below drives a
 * sequential, faithful fake proxy rather than real concurrent Postgres
 * transactions — see that file's top comment for the full reasoning. The
 * `RacingOrderRepository` subclass here injects a competing "winner" order
 * under the same idempotency key at the exact moment this call's own
 * `insert` runs, which is exactly what `PgOrderRepository.insert`'s
 * SAVEPOINT would observe if a concurrent transaction committed first.
 */
class RacingOrderRepository extends FakeOrderRepository {
  private injected = false;
  constructor(private readonly injectWinner: () => { order: Order; items: readonly OrderItem[] }) {
    super();
  }

  override async insert(order: Order, items: readonly OrderItem[]) {
    if (!this.injected) {
      this.injected = true;
      const winner = this.injectWinner();
      this.seed(winner.order, winner.items);
    }
    return super.insert(order, items);
  }
}

function setup(options?: {
  config?: Partial<Parameters<typeof buildOrderingConfig>[0]>;
  featureFlags?: FakeFeatureFlagReader;
}) {
  const products = new FakeProductRepository();
  const variants = new FakeProductVariantRepository();
  const getVariantForOrder = new GetVariantForOrder(variants, products);

  const variantStock = new FakeVariantStockRepository();
  const stockLedger = new FakeStockLedgerRepository();
  const inventoryUow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
  const identities = new FakeVariantIdentityReader();
  const reserveStock = new ReserveStock(inventoryUow, identities);
  const releaseStock = new ReleaseStock(inventoryUow);

  const orders = new FakeOrderRepository();
  const orderNumbers = new FakeOrderNumberSequenceRepository();
  const coupons = new FakeCouponRepository();
  const orderingUow = new FakeOrderingUnitOfWork(orders, orderNumbers, coupons);
  const deliveryZones = new FakeDeliveryZoneRepository();
  const shippingSettings = new FakeShippingSettingsRepository();
  const phoneBlocklist = new FakePhoneBlocklist();
  const config = buildOrderingConfig(options?.config);
  const validateCoupon = new ValidateCoupon(coupons);

  const messageTemplates = new FakeMessageTemplateRepository();
  const smsGateway = new FakeSmsGateway();
  const getStoreSettings = new GetStoreSettings(new FakeStoreSettingsRepository());
  const notifyOrderEvent = new NotifyOrderEvent(messageTemplates, smsGateway, getStoreSettings);

  const placeOrder = new PlaceOrder(
    orders,
    deliveryZones,
    shippingSettings,
    orderingUow,
    phoneBlocklist,
    { consume: async () => true, reset: async () => {} },
    config,
    getVariantForOrder,
    reserveStock,
    releaseStock,
    validateCoupon,
    options?.featureFlags ?? new FakeFeatureFlagReader(),
    notifyOrderEvent
  );

  // Seed one purchasable variant and a Dhaka zone by default.
  products.seed(buildProduct({ id: "p1", status: "published" }));
  variants.seed(buildVariant({ id: "v1", productId: "p1", sku: "SKU-1", size: "M", pricePoisha: 100_000, active: true }));
  identities.seed("v1", { sku: "SKU-1", size: "M" });
  variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 0 }));
  deliveryZones.seed({
    id: "zone-dhaka",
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

  return {
    products,
    variants,
    variantStock,
    stockLedger,
    orders,
    orderNumbers,
    coupons,
    deliveryZones,
    shippingSettings,
    phoneBlocklist,
    config,
    placeOrder,
    reserveStock,
    releaseStock,
    getVariantForOrder,
    validateCoupon,
    messageTemplates,
    smsGateway,
  };
}

const baseInput = {
  customerName: "Rahima Khatun",
  customerPhone: "01712345678",
  addressLine: "House 12, Road 5, Dhanmondi",
  district: "Dhaka",
  thana: "Dhanmondi",
  lines: [{ variantId: "v1", quantity: 2 }],
  paymentMethod: "cod" as const,
  consentTermsAccepted: true,
  ip: "203.0.113.1",
  now: new Date("2026-01-01T10:00:00Z"),
};

describe("PlaceOrder", () => {
  it("test case 1: valid COD checkout with a Dhaka address → Pending confirmation, unpaid", async () => {
    const { placeOrder, variantStock } = setup();

    const result = await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-1" });

    expect(result.idempotentReplay).toBe(false);
    expect(result.order.status).toBe("pending_confirmation");
    expect(result.order.paymentStatus).toBe("unpaid");
    expect(result.order.orderNumber).toMatch(/^QE-2026-\d{6}$/);
    expect(result.order.customerPhone).toBe("+8801712345678");
    expect(result.order.subtotalPoisha).toBe(200_000);
    expect(result.order.deliveryChargePoisha).toBe(7000);
    expect(result.order.couponCode).toBeNull();
    expect(result.order.discountPoisha).toBe(0);
    expect(result.order.totalPoisha).toBe(207_000);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.sku).toBe("SKU-1");
    expect((await variantStock.findById("v1"))?.reserved).toBe(2);
  });

  it("sends the order_confirmation notification for a genuinely new order, rendered from the saved template", async () => {
    const { placeOrder, messageTemplates, smsGateway } = setup();
    await messageTemplates.upsert(
      "order_confirmation",
      "sms",
      "en",
      "Hi {{customer_name}}, your order {{order_number}} ({{total_amount}}) is confirmed.",
      true,
      "staff-1"
    );

    const result = await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-notify" });

    expect(result.order.totalPoisha).toBe(207_000);
    expect(smsGateway.sentMessages).toHaveLength(1);
    expect(smsGateway.sentMessages[0]?.phone).toBe("+8801712345678");
    expect(smsGateway.sentMessages[0]?.message).toBe(
      `Hi Rahima Khatun, your order ${result.order.orderNumber} (৳2,070) is confirmed.`
    );
  });

  it("does not send a second notification for an idempotent replay of an already-placed order", async () => {
    const { placeOrder, messageTemplates, smsGateway } = setup();
    await messageTemplates.upsert("order_confirmation", "sms", "en", "Order {{order_number}} confirmed.", true, "staff-1");

    await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-replay" });
    await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-replay" });

    expect(smsGateway.sentMessages).toHaveLength(1);
  });

  it("test case 11: an AI-agent draft order uses the identical contract — source/ai_draft are first-class input, stock is really reserved", async () => {
    const { placeOrder, variantStock } = setup();

    const result = await placeOrder.execute({
      ...baseInput,
      source: "ai_agent",
      aiDraft: true,
      idempotencyKey: "key-ai-draft",
    });

    expect(result.order.source).toBe("ai_agent");
    expect(result.order.aiDraft).toBe(true);
    expect(result.order.status).toBe("pending_confirmation");
    expect((await variantStock.findById("v1"))?.reserved).toBe(2); // the same real reservation any other source gets — no channel-specific path.
  });

  it("a staff-entered manual order (source: 'staff') uses the identical contract too", async () => {
    const { placeOrder } = setup();
    const result = await placeOrder.execute({ ...baseInput, source: "staff", idempotencyKey: "key-staff" });
    expect(result.order.source).toBe("staff");
  });

  it("online and advance_cod orders are also created immediately as unpaid — see place-order.ts's docblock for the sequencing judgment call (setup for test cases 2/3)", async () => {
    const { placeOrder, deliveryZones } = setup();
    deliveryZones.seed({
      id: "zone-ctg",
      district: "Chattogram",
      thana: "Panchlaish",
      zoneName: "Outside Dhaka",
      chargeType: "fixed",
      deliveryChargePoisha: 13000,
      perKgBasePoisha: null,
      perKgRatePoisha: null,
      codEnabled: true,
      advanceRequired: true,
    });

    const result = await placeOrder.execute({
      ...baseInput,
      district: "Chattogram",
      thana: "Panchlaish",
      paymentMethod: "advance_cod",
      source: "website",
      idempotencyKey: "key-advance",
    });

    expect(result.order.paymentMethod).toBe("advance_cod");
    expect(result.order.paymentStatus).toBe("unpaid");
    expect(result.order.status).toBe("pending_confirmation");
  });

  it("test case 4 (zone guard): an advance-required zone rejects a plain COD payment method", async () => {
    const { placeOrder, deliveryZones } = setup();
    deliveryZones.seed({
      id: "zone-sylhet",
      district: "Sylhet",
      thana: "Sylhet Sadar",
      zoneName: "Outside Dhaka",
      chargeType: "fixed",
      deliveryChargePoisha: 15000,
      perKgBasePoisha: null,
      perKgRatePoisha: null,
      codEnabled: true,
      advanceRequired: true,
    });

    await expect(
      placeOrder.execute({
        ...baseInput,
        district: "Sylhet",
        thana: "Sylhet Sadar",
        paymentMethod: "cod",
        source: "website",
        idempotencyKey: "key-advance-reject",
      })
    ).rejects.toThrow(AdvancePaymentRequiredError);
  });

  it("a COD-disabled zone rejects a COD payment method", async () => {
    const { placeOrder, deliveryZones } = setup();
    deliveryZones.seed({
      id: "zone-rangpur",
      district: "Rangpur",
      thana: "Rangpur Sadar",
      zoneName: "Outside Dhaka",
      chargeType: "fixed",
      deliveryChargePoisha: 15000,
      perKgBasePoisha: null,
      perKgRatePoisha: null,
      codEnabled: false,
      advanceRequired: false,
    });

    await expect(
      placeOrder.execute({
        ...baseInput,
        district: "Rangpur",
        thana: "Rangpur Sadar",
        paymentMethod: "cod",
        source: "website",
        idempotencyKey: "key-cod-disabled",
      })
    ).rejects.toThrow(CodNotAvailableError);
  });

  it("test case 5: invalid phone formats are rejected (10 digits, 12 digits, non-numeric)", async () => {
    const { placeOrder } = setup();

    for (const badPhone of ["0171234567", "017123456789", "not-a-phone"]) {
      await expect(
        placeOrder.execute({ ...baseInput, customerPhone: badPhone, source: "website", idempotencyKey: `bad-${badPhone}` })
      ).rejects.toThrow(ValidationDomainError);
    }
  });

  it("test case 10: a district/thana not in delivery_zones is rejected", async () => {
    const { placeOrder } = setup();

    await expect(
      placeOrder.execute({
        ...baseInput,
        district: "Nowhere",
        thana: "Nowhere Sadar",
        source: "website",
        idempotencyKey: "key-unknown-zone",
      })
    ).rejects.toThrow(UnsupportedDeliveryZoneError);
  });

  it("rejects an order without terms consent", async () => {
    const { placeOrder } = setup();
    await expect(
      placeOrder.execute({ ...baseInput, consentTermsAccepted: false, source: "website", idempotencyKey: "key-no-consent" })
    ).rejects.toThrow(ConsentRequiredError);
  });

  it("re-validates price/identity/purchasability server-side — an inactive variant is rejected even though the client asked for it", async () => {
    const { placeOrder, variants } = setup();
    variants.seed(buildVariant({ id: "v2", productId: "p1", sku: "SKU-2", active: false }));

    await expect(
      placeOrder.execute({
        ...baseInput,
        lines: [{ variantId: "v2", quantity: 1 }],
        source: "website",
        idempotencyKey: "key-inactive-variant",
      })
    ).rejects.toThrow(VariantNotPurchasableError);
  });

  it("test case 8 (proxy): the last unit sold out surfaces no order, stock stays untouched by the loser", async () => {
    const { placeOrder, variantStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 1, reserved: 0 }));

    await expect(
      placeOrder.execute({
        ...baseInput,
        lines: [{ variantId: "v1", quantity: 2 }],
        source: "website",
        idempotencyKey: "key-sold-out",
      })
    ).rejects.toThrow(SoldOutError);

    const stock = await variantStock.findById("v1");
    expect(stock?.reserved).toBe(0);
    expect(stock?.available).toBe(1);
  });

  it("test case 6: same phone + same SKU/size/qty lines within 30 minutes flags duplicate_order, but still creates the order", async () => {
    const { placeOrder } = setup();

    const first = await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-dup-1" });
    expect(first.order.riskFlags).not.toContain("duplicate_order");

    const second = await placeOrder.execute({
      ...baseInput,
      now: new Date(baseInput.now.getTime() + 10 * 60 * 1000),
      source: "website",
      idempotencyKey: "key-dup-2",
    });

    expect(second.idempotentReplay).toBe(false);
    expect(second.order.riskFlags).toContain("duplicate_order");
  });

  it("does not flag duplicate_order once the 30-minute window has elapsed", async () => {
    const { placeOrder } = setup();
    await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-nodup-1" });

    const second = await placeOrder.execute({
      ...baseInput,
      now: new Date(baseInput.now.getTime() + 31 * 60 * 1000),
      source: "website",
      idempotencyKey: "key-nodup-2",
    });

    expect(second.order.riskFlags).not.toContain("duplicate_order");
  });

  it("flags blocklisted_phone when PhoneBlocklist says so", async () => {
    const { placeOrder, phoneBlocklist } = setup();
    phoneBlocklist.block("+8801712345678");

    const result = await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-blocklist" });
    expect(result.order.riskFlags).toContain("blocklisted_phone");
  });

  it("flags incomplete_address for a too-short address", async () => {
    const { placeOrder } = setup();
    const result = await placeOrder.execute({
      ...baseInput,
      addressLine: "n/a",
      source: "website",
      idempotencyKey: "key-incomplete-address",
    });
    expect(result.order.riskFlags).toContain("incomplete_address");
  });

  it("flags first_time_high_value_order_outside_dhaka for a first order above the threshold outside Dhaka", async () => {
    const { placeOrder, deliveryZones, variants, variantStock } = setup();
    deliveryZones.seed({
      id: "zone-ctg-2",
      district: "Chattogram",
      thana: "Panchlaish",
      zoneName: "Outside Dhaka",
      chargeType: "fixed",
      deliveryChargePoisha: 13000,
      perKgBasePoisha: null,
      perKgRatePoisha: null,
      codEnabled: true,
      advanceRequired: false,
    });
    variants.seed(
      buildVariant({ id: "v-expensive", productId: "p1", sku: "SKU-EXP", pricePoisha: 600_000, active: true })
    );
    variantStock.seed(buildVariantStock({ variantId: "v-expensive", onHand: 5, reserved: 0 }));

    const result = await placeOrder.execute({
      ...baseInput,
      district: "Chattogram",
      thana: "Panchlaish",
      lines: [{ variantId: "v-expensive", quantity: 1 }],
      source: "website",
      idempotencyKey: "key-high-value",
    });

    expect(result.order.riskFlags).toContain("first_time_high_value_order_outside_dhaka");
  });

  it("test case 7: idempotency-key replay (simple retry) returns the same order and reserves stock only once", async () => {
    const { placeOrder, variantStock } = setup();

    const first = await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-retry" });
    const second = await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-retry" });

    expect(second.idempotentReplay).toBe(true);
    expect(second.order.id).toBe(first.order.id);
    expect(second.order.orderNumber).toBe(first.order.orderNumber);
    expect((await variantStock.findById("v1"))?.reserved).toBe(2); // not 4
  });

  it("test case 7 (the real race): a concurrent request with the same idempotency key is compensated — the loser's reservation is released, the winner's order is returned, and stock is reserved exactly once", async () => {
    const { variants, products, variantStock, stockLedger, deliveryZones, shippingSettings, phoneBlocklist, config, coupons } =
      setup();

    const racingOrders = new RacingOrderRepository(() => {
      const winnerOrder = new Order({
        id: "winner-id",
        orderNumber: "QE-2026-000001",
        status: "pending_confirmation",
        source: "website",
        idempotencyKey: "key-race",
        aiDraft: false,
        customerName: baseInput.customerName,
        customerPhone: "+8801712345678",
        addressLine: baseInput.addressLine,
        district: baseInput.district,
        thana: baseInput.thana,
        deliveryZone: "Dhaka Metro",
        deliveryChargePoisha: 7000,
        couponCode: null,
        discountPoisha: 0,
        subtotalPoisha: 200_000,
        totalPoisha: 207_000,
        paymentMethod: "cod",
        paymentStatus: "unpaid",
        advancePaidPoisha: 0,
        paymentGatewaySessionKey: null,
        consentTermsAt: baseInput.now,
        consentMarketingAt: null,
        riskFlags: [],
        cancelledReason: null,
        createdAt: baseInput.now,
        updatedAt: baseInput.now,
      });
      const winnerItem = new OrderItem({
        id: "winner-item-id",
        orderId: "winner-id",
        variantId: "v1",
        sku: "SKU-1",
        size: "M",
        quantity: 2,
        unitPricePoisha: 100_000,
        lineTotalPoisha: 200_000,
      });
      return { order: winnerOrder, items: [winnerItem] };
    });

    const orderNumbers = new FakeOrderNumberSequenceRepository();
    const orderingUow = new FakeOrderingUnitOfWork(racingOrders, orderNumbers, coupons);
    const identities = new FakeVariantIdentityReader();
    identities.seed("v1", { sku: "SKU-1", size: "M" });
    const inventoryUow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const reserveStock = new ReserveStock(inventoryUow, identities);
    const releaseStock = new ReleaseStock(inventoryUow);
    const getVariantForOrder = new GetVariantForOrder(variants, products);
    const validateCoupon = new ValidateCoupon(coupons);
    const notifyOrderEvent = new NotifyOrderEvent(
      new FakeMessageTemplateRepository(),
      new FakeSmsGateway(),
      new GetStoreSettings(new FakeStoreSettingsRepository())
    );

    const placeOrder = new PlaceOrder(
      racingOrders,
      deliveryZones,
      shippingSettings,
      orderingUow,
      phoneBlocklist,
      { consume: async () => true, reset: async () => {} },
      config,
      getVariantForOrder,
      reserveStock,
      releaseStock,
      validateCoupon,
      new FakeFeatureFlagReader(),
      notifyOrderEvent
    );

    // Simulate the winner's own, already-committed ReserveStock call —
    // both requests reserve independently under their own orderId before
    // either knows it's the loser (see place-order.ts's docblock, point 5).
    await reserveStock.execute({ orderId: "winner-id", lines: [{ variantId: "v1", qty: 2 }] });

    const result = await placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-race" });

    expect(result.idempotentReplay).toBe(true);
    expect(result.order.id).toBe("winner-id");
    expect(result.order.orderNumber).toBe("QE-2026-000001");

    // Exactly one unit's worth of stock is reserved — the winner's. The
    // loser's own reservation (made before it discovered the conflict) was
    // compensated via ReleaseStock.
    const stock = await variantStock.findById("v1");
    expect(stock?.reserved).toBe(2);
    expect(stock?.available).toBe(3);

    const releaseEntries = stockLedger.entries.filter((e) => e.movementType === "release");
    expect(releaseEntries).toHaveLength(1);
  });

  it("specs/checkout.md #17: rejects a guest order when checkout.guest_checkout is turned off", async () => {
    const { placeOrder } = setup({ featureFlags: new FakeFeatureFlagReader({ "checkout.guest_checkout": false }) });

    await expect(
      placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-guest-blocked" })
    ).rejects.toThrow(FeatureDisabledDomainError);
  });

  it("specs/checkout.md #17: still allows an authenticated customer to check out when checkout.guest_checkout is off", async () => {
    const { placeOrder } = setup({ featureFlags: new FakeFeatureFlagReader({ "checkout.guest_checkout": false }) });

    const result = await placeOrder.execute({
      ...baseInput,
      source: "website",
      idempotencyKey: "key-authenticated-ok",
      authenticatedCustomerPhone: "+8801712345678",
    });

    expect(result.order.status).toBe("pending_confirmation");
  });

  it("per-IP rate limiting rejects a checkout attempt once the limit is consumed", async () => {
    const { orders, deliveryZones, shippingSettings, phoneBlocklist, config, variants, products, variantStock, stockLedger, coupons } =
      setup();
    const identities = new FakeVariantIdentityReader();
    identities.seed("v1", { sku: "SKU-1", size: "M" });
    const inventoryUow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const reserveStock = new ReserveStock(inventoryUow, identities);
    const releaseStock = new ReleaseStock(inventoryUow);
    const getVariantForOrder = new GetVariantForOrder(variants, products);
    const orderNumbers = new FakeOrderNumberSequenceRepository();
    const orderingUow = new FakeOrderingUnitOfWork(orders, orderNumbers, coupons);
    const validateCoupon = new ValidateCoupon(coupons);
    const notifyOrderEvent = new NotifyOrderEvent(
      new FakeMessageTemplateRepository(),
      new FakeSmsGateway(),
      new GetStoreSettings(new FakeStoreSettingsRepository())
    );

    const placeOrder = new PlaceOrder(
      orders,
      deliveryZones,
      shippingSettings,
      orderingUow,
      phoneBlocklist,
      { consume: async () => false, reset: async () => {} },
      config,
      getVariantForOrder,
      reserveStock,
      releaseStock,
      validateCoupon,
      new FakeFeatureFlagReader(),
      notifyOrderEvent
    );

    await expect(
      placeOrder.execute({ ...baseInput, source: "website", idempotencyKey: "key-rate-limited" })
    ).rejects.toThrow(RateLimitedError);
  });

  describe("specs/checkout.md #5a: dynamic delivery charge", () => {
    it("charges per_kg based on the cart's total shippable weight, including the default-item-weight fallback", async () => {
      const { placeOrder, deliveryZones, variants, variantStock } = setup();
      deliveryZones.seed({
        id: "zone-perkg",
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
      variantStock.seed(buildVariantStock({ variantId: "v-heavy", onHand: 10, reserved: 0 }));

      const result = await placeOrder.execute({
        ...baseInput,
        district: "Khulna",
        thana: "Khulna Sadar",
        lines: [{ variantId: "v-heavy", quantity: 3 }], // 3 × 400g default = 1200g → 1 extra kg-unit
        source: "website",
        idempotencyKey: "key-perkg",
      });

      expect(result.order.deliveryChargePoisha).toBe(6000 + 3000 * 1);
    });

    it("a free-shipping threshold overrides the computed charge to 0", async () => {
      const { placeOrder, shippingSettings } = setup();
      await shippingSettings.update({ freeShippingThresholdPoisha: 100_000 });

      const result = await placeOrder.execute({
        ...baseInput, // subtotal 200_000 >= threshold
        source: "website",
        idempotencyKey: "key-free-threshold",
      });

      expect(result.order.deliveryChargePoisha).toBe(0);
      expect(result.order.totalPoisha).toBe(200_000);
    });
  });

  describe("specs/coupons.md: coupon redemption inside PlaceOrder", () => {
    it("applies a valid coupon's discount and records exactly one redemption", async () => {
      const { placeOrder, coupons } = setup();
      coupons.seed(buildCoupon({ id: "c1", code: "SAVE10", type: "percent", value: 10 }));

      const result = await placeOrder.execute({
        ...baseInput,
        couponCode: "save10",
        source: "website",
        idempotencyKey: "key-coupon",
      });

      expect(result.order.couponCode).toBe("SAVE10");
      expect(result.order.discountPoisha).toBe(20_000); // 10% of 200_000
      expect(result.order.totalPoisha).toBe(200_000 - 20_000 + 7000);
      expect(await coupons.countRedemptionsForCustomer("c1", "+8801712345678")).toBe(1);
      expect((await coupons.findById("c1"))?.usesTotal).toBe(1);
    });

    it("drops the discount and still places the order at full price when the coupon code doesn't exist", async () => {
      const { placeOrder } = setup();

      const result = await placeOrder.execute({
        ...baseInput,
        couponCode: "NOPE",
        source: "website",
        idempotencyKey: "key-bad-coupon",
      });

      expect(result.order.couponCode).toBeNull();
      expect(result.order.discountPoisha).toBe(0);
      expect(result.order.totalPoisha).toBe(207_000);
    });

    it("specs/coupons.md test case 6: two concurrent orders racing a max_uses_total=1 coupon — exactly one gets the discount, the other still places successfully at full price", async () => {
      const { placeOrder, coupons } = setup();
      coupons.seed(buildCoupon({ id: "c1", code: "ONEUSE", type: "fixed", value: 5000, maxUsesTotal: 1 }));

      // Sequential "race": the fake's tryRedeem is not literally concurrent,
      // but it faithfully reproduces the real atomic UPDATE's outcome —
      // the first caller to reach it wins, the second's WHERE clause
      // matches zero rows (same precedent as reserve-stock.test.ts's own
      // "race" tests, see place-order.test.ts's RacingOrderRepository
      // comment above).
      const first = await placeOrder.execute({
        ...baseInput,
        couponCode: "ONEUSE",
        source: "website",
        idempotencyKey: "key-race-1",
      });
      const second = await placeOrder.execute({
        ...baseInput,
        customerPhone: "01811111111",
        couponCode: "ONEUSE",
        source: "website",
        idempotencyKey: "key-race-2",
      });

      expect(first.order.couponCode).toBe("ONEUSE");
      expect(first.order.discountPoisha).toBe(5000);

      // The loser still places successfully, just at full price — per
      // specs/coupons.md's Edge cases ("the loser's order still succeeds
      // at full price rather than failing the whole checkout").
      expect(second.order.status).toBe("pending_confirmation");
      expect(second.order.couponCode).toBeNull();
      expect(second.order.discountPoisha).toBe(0);

      expect((await coupons.findById("c1"))?.usesTotal).toBe(1);
    });

    it("specs/coupons.md test case 7: a per-customer limit of 1 rejects a second order from the same phone, but the order still succeeds at full price", async () => {
      const { placeOrder, coupons } = setup();
      coupons.seed(buildCoupon({ id: "c1", code: "ONCE", type: "percent", value: 10, maxUsesPerCustomer: 1 }));

      const first = await placeOrder.execute({
        ...baseInput,
        couponCode: "ONCE",
        source: "website",
        idempotencyKey: "key-percust-1",
      });
      expect(first.order.couponCode).toBe("ONCE");

      const second = await placeOrder.execute({
        ...baseInput,
        couponCode: "ONCE",
        source: "website",
        idempotencyKey: "key-percust-2",
      });
      expect(second.order.couponCode).toBeNull();
      expect(second.order.discountPoisha).toBe(0);
      expect(second.order.status).toBe("pending_confirmation");
    });

    it("drops the discount without blocking the order when min_order_poisha isn't met", async () => {
      const { placeOrder, coupons } = setup();
      coupons.seed(buildCoupon({ id: "c1", code: "BIGORDER", type: "fixed", value: 5000, minOrderPoisha: 500_000 }));

      const result = await placeOrder.execute({
        ...baseInput, // subtotal only 200_000
        couponCode: "BIGORDER",
        source: "website",
        idempotencyKey: "key-min-order",
      });

      expect(result.order.couponCode).toBeNull();
      expect(result.order.discountPoisha).toBe(0);
    });
  });
});
