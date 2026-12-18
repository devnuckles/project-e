import type { DeliveryZone } from "../domain/ordering.types";

export interface CalculateDeliveryChargeInput {
  readonly zone: DeliveryZone;
  /** Sum of every line's shippable weight × quantity (see sumShippableWeightGrams below) — grams, not kg. */
  readonly totalWeightGrams: number;
  readonly subtotalPoisha: number;
  /** specs/checkout.md #5a: shipping_settings.free_shipping_threshold_poisha — null means no threshold. */
  readonly freeShippingThresholdPoisha: number | null;
}

export interface CalculateDeliveryChargeResult {
  readonly chargeType: DeliveryZone["chargeType"];
  readonly deliveryChargePoisha: number;
}

/**
 * specs/checkout.md #5a — the single source of truth for a zone's delivery
 * charge, used by BOTH `GetCheckoutQuote` and `PlaceOrder` (never
 * duplicated — see each call site). Pure function: no I/O, no randomness,
 * everything it needs is passed in.
 *
 * `free` → 0. `fixed` → the zone's own `deliveryChargePoisha` (the existing
 * column, reused as-is). `per_kg` → `per_kg_base_poisha` for the first kg
 * plus `per_kg_rate_poisha` for each additional kg, rounded up (1.2kg over
 * the first kg → 2 extra kg-units, per the spec's own worked example).
 * Finally, regardless of charge_type, a non-null free-shipping threshold
 * that the subtotal meets or exceeds overrides the computed charge to 0.
 */
export function calculateDeliveryCharge(input: CalculateDeliveryChargeInput): CalculateDeliveryChargeResult {
  const chargeType = input.zone.chargeType;
  let deliveryChargePoisha: number;

  switch (chargeType) {
    case "free":
      deliveryChargePoisha = 0;
      break;
    case "fixed":
      deliveryChargePoisha = input.zone.deliveryChargePoisha;
      break;
    case "per_kg": {
      const basePoisha = input.zone.perKgBasePoisha ?? 0;
      const ratePoisha = input.zone.perKgRatePoisha ?? 0;
      const totalKg = input.totalWeightGrams / 1000;
      const extraKg = Math.max(0, Math.ceil(totalKg) - 1);
      deliveryChargePoisha = basePoisha + ratePoisha * extraKg;
      break;
    }
  }

  if (input.freeShippingThresholdPoisha !== null && input.subtotalPoisha >= input.freeShippingThresholdPoisha) {
    deliveryChargePoisha = 0;
  }

  return { chargeType, deliveryChargePoisha };
}

export interface ShippableLine {
  readonly quantity: number;
  readonly shippingWeightGrams: number | null;
}

/**
 * specs/checkout.md #5a: "sum of each line's shipping_weight_grams ×
 * quantity, falling back to a configured default per item when a variant
 * has no weight set." `defaultItemWeightGrams` reuses the Courier module's
 * own `COURIER_DEFAULT_ITEM_WEIGHT_GRAMS` env var (see
 * ordering-config.ts) rather than inventing a second, unrelated default.
 */
export function sumShippableWeightGrams(lines: readonly ShippableLine[], defaultItemWeightGrams: number): number {
  return lines.reduce((sum, line) => sum + (line.shippingWeightGrams ?? defaultItemWeightGrams) * line.quantity, 0);
}
