import type { RateLimitPolicy } from "../../shared/domain/rate-limiter";

/**
 * All the "(proposed, confirm before building)" numbers from specs/auth.md
 * #9/#10/#3/#6, collected so use cases depend on one injected value object
 * instead of a pile of primitive constructor params. Built from env in
 * identity.module.ts.
 */
export interface IdentityConfig {
  readonly staffRefreshTtlDays: number;
  readonly customerRefreshTtlDays: number;
  readonly otpTtlMinutes: number;
  readonly loginRateLimit: {
    readonly perAccount: RateLimitPolicy;
    readonly perIp: RateLimitPolicy;
  };
  readonly totpRateLimit: RateLimitPolicy;
  readonly otpRequestRateLimit: {
    readonly perPhone: RateLimitPolicy;
    readonly perIp: RateLimitPolicy;
  };
  readonly otpVerifyRateLimit: RateLimitPolicy;
  readonly captchaTtlMinutes: number;
  readonly captchaRateLimit: {
    readonly perIp: RateLimitPolicy;
  };
}
