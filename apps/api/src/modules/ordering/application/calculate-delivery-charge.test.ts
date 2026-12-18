import { describe, expect, it } from "bun:test";
import { calculateDeliveryCharge, sumShippableWeightGrams } from "./calculate-delivery-charge";
import type { DeliveryZone } from "../domain/ordering.types";

function buildZone(overrides: Partial<DeliveryZone> = {}): DeliveryZone {
  return {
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
    ...overrides,
  };
}

describe("calculateDeliveryCharge", () => {
  it("free zone always charges 0", () => {
    const result = calculateDeliveryCharge({
      zone: buildZone({ chargeType: "free", deliveryChargePoisha: 9999 }),
      totalWeightGrams: 5000,
      subtotalPoisha: 100_000,
      freeShippingThresholdPoisha: null,
    });
    expect(result).toEqual({ chargeType: "free", deliveryChargePoisha: 0 });
  });

  it("fixed zone charges its own deliveryChargePoisha regardless of weight", () => {
    const result = calculateDeliveryCharge({
      zone: buildZone({ chargeType: "fixed", deliveryChargePoisha: 7000 }),
      totalWeightGrams: 50_000,
      subtotalPoisha: 100_000,
      freeShippingThresholdPoisha: null,
    });
    expect(result).toEqual({ chargeType: "fixed", deliveryChargePoisha: 7000 });
  });

  it("per_kg zone charges only the base for up to 1kg", () => {
    const result = calculateDeliveryCharge({
      zone: buildZone({ chargeType: "per_kg", perKgBasePoisha: 6000, perKgRatePoisha: 3000 }),
      totalWeightGrams: 900,
      subtotalPoisha: 100_000,
      freeShippingThresholdPoisha: null,
    });
    expect(result).toEqual({ chargeType: "per_kg", deliveryChargePoisha: 6000 });
  });

  it("per_kg zone rounds up: 1.2kg over the first kg charges 2 extra kg-units (the spec's own worked example)", () => {
    const result = calculateDeliveryCharge({
      zone: buildZone({ chargeType: "per_kg", perKgBasePoisha: 6000, perKgRatePoisha: 3000 }),
      totalWeightGrams: 2200, // 2.2kg total → ceil(2.2) - 1 = 2 extra kg-units
      subtotalPoisha: 100_000,
      freeShippingThresholdPoisha: null,
    });
    expect(result).toEqual({ chargeType: "per_kg", deliveryChargePoisha: 6000 + 3000 * 2 });
  });

  it("per_kg zone with exactly 1kg charges only the base (no extra kg-units)", () => {
    const result = calculateDeliveryCharge({
      zone: buildZone({ chargeType: "per_kg", perKgBasePoisha: 6000, perKgRatePoisha: 3000 }),
      totalWeightGrams: 1000,
      subtotalPoisha: 100_000,
      freeShippingThresholdPoisha: null,
    });
    expect(result.deliveryChargePoisha).toBe(6000);
  });

  it("free-shipping threshold overrides a fixed zone's charge to 0 once subtotal meets it", () => {
    const result = calculateDeliveryCharge({
      zone: buildZone({ chargeType: "fixed", deliveryChargePoisha: 7000 }),
      totalWeightGrams: 500,
      subtotalPoisha: 300_000,
      freeShippingThresholdPoisha: 300_000,
    });
    expect(result.deliveryChargePoisha).toBe(0);
  });

  it("free-shipping threshold overrides a per_kg zone's charge to 0 once subtotal exceeds it", () => {
    const result = calculateDeliveryCharge({
      zone: buildZone({ chargeType: "per_kg", perKgBasePoisha: 6000, perKgRatePoisha: 3000 }),
      totalWeightGrams: 5000,
      subtotalPoisha: 500_000,
      freeShippingThresholdPoisha: 300_000,
    });
    expect(result.deliveryChargePoisha).toBe(0);
  });

  it("does not override when subtotal is below the threshold", () => {
    const result = calculateDeliveryCharge({
      zone: buildZone({ chargeType: "fixed", deliveryChargePoisha: 7000 }),
      totalWeightGrams: 500,
      subtotalPoisha: 100_000,
      freeShippingThresholdPoisha: 300_000,
    });
    expect(result.deliveryChargePoisha).toBe(7000);
  });
});

describe("sumShippableWeightGrams", () => {
  it("uses each line's own weight × quantity when set", () => {
    const total = sumShippableWeightGrams(
      [
        { quantity: 2, shippingWeightGrams: 300 },
        { quantity: 1, shippingWeightGrams: 500 },
      ],
      400
    );
    expect(total).toBe(2 * 300 + 1 * 500);
  });

  it("falls back to the default item weight when a line has no weight set", () => {
    const total = sumShippableWeightGrams(
      [
        { quantity: 2, shippingWeightGrams: null },
        { quantity: 1, shippingWeightGrams: 500 },
      ],
      400
    );
    expect(total).toBe(2 * 400 + 1 * 500);
  });
});
