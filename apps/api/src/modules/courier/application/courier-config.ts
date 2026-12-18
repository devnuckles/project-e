/**
 * Store pickup details every booking call sends (spec #3's "store pickup
 * details") and the retry backoff schedule (spec #7, "Judgment calls locked
 * in for this build": 1m, 5m, 15m, 1h, then needs-manual-retry).
 *
 * `defaultItemWeightGrams` is a judgment call this build had to make: the
 * spec's #3 asks for "item description/weight" sent to the courier, but
 * neither `Order`/`OrderItem` (specs/checkout.md) nor `AdminVariant`
 * (specs/catalog.md) carry a weight field anywhere in this codebase today —
 * there is no real per-SKU weight to read. Rather than block courier
 * booking on a Catalog schema change outside this task's scope, weight is
 * estimated as `defaultItemWeightGrams * total quantity`, configurable via
 * env, and documented here and in the build report as an approximation to
 * replace once Catalog tracks real per-variant weight.
 */
export interface CourierConfig {
  readonly pickupStoreName: string;
  readonly pickupAddressLine: string;
  readonly pickupPhone: string;
  readonly defaultItemWeightGrams: number;
  readonly retryBackoffMinutes: readonly number[];
  readonly maxRetryAttempts: number;
}
