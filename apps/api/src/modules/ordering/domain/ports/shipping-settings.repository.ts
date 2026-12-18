import type { ShippingSettings } from "../ordering.types";

/**
 * specs/checkout.md #5a/"Data and API": the single store-wide
 * `shipping_settings` row (free-shipping threshold). Modelled as a
 * get/upsert pair rather than a generic repository — there is exactly one
 * row, enforced at the database level (see the migration's `CHECK (id = 1)`),
 * same "single settings row" shape as feature-flags but keyed by a fixed id
 * instead of a natural key since there's nothing to key it by.
 */
export interface ShippingSettingsRepository {
  get(): Promise<ShippingSettings>;
  update(settings: ShippingSettings, updatedBy: string | null): Promise<ShippingSettings>;
}
