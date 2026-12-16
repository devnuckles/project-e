export interface RateLimitPolicy {
  readonly max: number;
  readonly windowSeconds: number;
}

/**
 * Per-key sliding-window counter. `key` already encodes what's being
 * limited (e.g. `login:account:<id>`, `login:ip:<ip>`, `otp:phone:<phone>`)
 * so one port serves every limiter specs/auth.md #9/#10 calls for.
 */
export interface RateLimiter {
  /** Returns true if this attempt is allowed, recording it either way. */
  consume(key: string, policy: RateLimitPolicy, now: Date): Promise<boolean>;
  reset(key: string): Promise<void>;
}
