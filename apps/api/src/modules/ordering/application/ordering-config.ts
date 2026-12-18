import type { RateLimitPolicy } from "../../shared/domain/rate-limiter";

/**
 * Same pattern as Identity's `IdentityConfig`: every ambiguous "configure
 * this before building" number the spec leaves open, collected so use
 * cases depend on one injected value instead of a pile of constructor
 * primitives. Built from env in ordering.module.ts. Every threshold below
 * that isn't explicitly pinned by specs/checkout.md or
 * specs/stock-reservation.md is a documented judgment call — see this
 * file's fields and the final build report.
 */
export interface OrderingConfig {
  /** specs/stock-reservation.md #7: default 24h, "adjustable in admin settings" — modelled here as env config since there's no admin-settings store yet. */
  readonly confirmationTimeoutHours: number;

  /** specs/checkout.md #7: "within 30 minutes of a prior order." */
  readonly duplicateOrderWindowMinutes: number;

  /**
   * Judgment call: specs/checkout.md #10 names the
   * `first_time_high_value_order_outside_dhaka` flag but never defines
   * "high value." ৳5,000 (500000 poisha) is a reasonable placeholder for a
   * ladies'-fashion storefront's typical order size — a human should tune
   * this against real order data before relying on it for fraud triage.
   */
  readonly highValueThresholdPoisha: number;

  /**
   * Judgment call: specs/checkout.md #10 names `incomplete_address` but
   * never defines what counts as incomplete. Flagging anything shorter
   * than this many characters is a crude proxy (catches "n/a", a bare
   * house number, etc.) — a human reviewing the confirmation queue makes
   * the real judgment call; this just surfaces a hint early.
   */
  readonly incompleteAddressMinLength: number;

  /** specs/checkout.md Security notes: "quantities ... capped per line." No spec-given number; a boutique storefront's realistic per-line cap. */
  readonly maxQuantityPerLine: number;

  /**
   * specs/checkout.md #5a: "falling back to a configured default per item
   * when a variant has no weight set" — deliberately reuses the Courier
   * module's own `COURIER_DEFAULT_ITEM_WEIGHT_GRAMS` env var (see
   * ordering.module.ts) rather than inventing a second, unrelated default;
   * the task's own instructions call this out explicitly ("don't invent a
   * second unrelated default").
   */
  readonly defaultItemWeightGrams: number;

  readonly checkoutRateLimit: {
    readonly perIp: RateLimitPolicy;
    readonly perPhone: RateLimitPolicy;
  };
  readonly quoteRateLimit: {
    readonly perIp: RateLimitPolicy;
  };
  readonly trackingRateLimit: {
    readonly perIp: RateLimitPolicy;
  };
}
