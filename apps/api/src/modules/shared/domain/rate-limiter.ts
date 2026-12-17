export interface RateLimitPolicy {
  readonly max: number;
  readonly windowSeconds: number;
}

/**
 * Per-key sliding-window counter, shared by any bounded context that needs
 * rate limiting (Identity's login/OTP attempts, Ordering's checkout-submit
 * per AGENTS.md's non-negotiables, and so on). `key` already encodes what's
 * being limited (e.g. `login:account:<id>`, `checkout:phone:<phone>`) so one
 * port serves every limiter any context calls for.
 */
export interface RateLimiter {
  /** Returns true if this attempt is allowed, recording it either way. */
  consume(key: string, policy: RateLimitPolicy, now: Date): Promise<boolean>;
  reset(key: string): Promise<void>;
}
