import { ApiError } from "./api-client";

// Maps the API's machine-readable error codes (apps/api identity module,
// specs/auth.md) to on-brand, customer-facing copy. Never show a raw server
// `message` or stack to the shopper — unrecognised codes get a generic
// friendly fallback.
const FRIENDLY_MESSAGES: Record<string, string> = {
  RATE_LIMITED: "Too many attempts — please wait a bit and try again.",
  INVALID_OTP_CODE: "That code isn't right or has expired. Check and try again, or request a new one.",
  INVALID_CAPTCHA: "That captcha answer wasn't right — try the new one below.",
  NETWORK_ERROR: "We couldn't reach the server. Check your connection and try again.",
  // specs/auth.md #15 / specs/feature-flags.md: an Owner turned sign-in by phone code off.
  FEATURE_DISABLED: "Sign-in by phone code is temporarily unavailable. Please try again later.",
  // get-order-for-tracking.ts: deliberately the same message whether the order
  // number doesn't exist or the phone just doesn't match it (no enumeration).
  ORDER_NOT_FOUND: "We couldn't find an order with that number and phone number. Please double-check both and try again.",
};

const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

export function friendlyErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code) {
    return FRIENDLY_MESSAGES[error.code] ?? FALLBACK_MESSAGE;
  }
  return FALLBACK_MESSAGE;
}
