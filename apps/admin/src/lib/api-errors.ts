// Machine-readable error `code`s the API returns (see POST /auth/staff/login
// and friends in apps/api's identity module) mapped to on-brand, user-facing
// copy. Never show a raw server message/stack to the user — anything we
// don't recognise here falls back to a generic message.
export const ERROR_COPY: Record<string, string> = {
  INVALID_CREDENTIALS: "That email/phone or password isn't right.",
  ACCOUNT_LOCKED: "Too many attempts — try again in a few minutes.",
  INVALID_TOTP_CODE: "That code didn't work — check your authenticator app and try again.",
  INVALID_CAPTCHA: "That captcha answer wasn't right — try the new one below.",
  // Treated like a wrong code in the UI per the spec, but the copy nudges
  // the user to restart since the pending-login reference itself is dead.
  INVALID_PENDING_LOGIN: "Your login session expired — please start again.",
  // specs/staff-management.md: create-staff conflict and acting on an id
  // that doesn't exist (or is being treated as not found, e.g. a deactivated
  // account — see #8 of that spec).
  CONFLICT: "An account with that email or phone already exists.",
  NOT_FOUND: "That staff account couldn't be found — it may have been removed or already deactivated.",

  // --- Catalog (specs/catalog.md; codes registered in
  // apps/api/src/common/filters/all-exceptions.filter.ts's DOMAIN_ERROR_STATUS) ---
  SKU_ALREADY_EXISTS: "That SKU is already used by another variant — choose a different one.",
  SLUG_ALREADY_EXISTS: "That URL slug is already taken — choose another one.",
  SLUG_IMMUTABLE: "This product is published, so its slug can't change. Unpublish it first, then edit the slug.",
  SIZE_CHART_IN_USE: "This size chart is still linked to a product and can't be deleted.",
  VALIDATION: "Check the highlighted fields and try again.",
  // PUBLISH_BLOCKED, BRAND_NAME_BLOCKED and VARIANT_HAS_OPEN_RESERVATIONS are
  // intentionally absent here: the server's message for those already names
  // the specific reasons/matched term/count (see PASS_THROUGH_MESSAGE_CODES
  // below), which is more useful than a generic line would be.

  // --- Courier booking (specs/courier-booking.md) ---
  ALREADY_BOOKED: "This order already has an active courier booking.",
  ORDER_NOT_PACKED: "This order isn't packed yet, so it can't be booked with a courier.",
  UNKNOWN_DISTRICT_COURIER: "No default courier is set for this district — choose one explicitly.",
  COURIER_GATEWAY_ERROR: "The courier didn't respond — it will be retried automatically, or you can retry it yourself.",
  FEATURE_DISABLED: "That courier is currently turned off by an Owner.",

  // --- Dynamic delivery charge / shipping settings (specs/checkout.md #5a) ---
  UNSUPPORTED_DELIVERY_ZONE: "No delivery zone covers that district/thana combination yet.",

  // --- Coupons (specs/coupons.md) — most coupon DomainError messages are
  // already specific/admin-facing (e.g. the ৳ minimum-order amount), so
  // they're pass-through below rather than given a generic line here.
};

export const GENERIC_ERROR_MESSAGE = "Something went wrong, try again.";
export const FORBIDDEN_MESSAGE = "You don't have permission to do this — ask an owner or manager for access.";

// Some error `code`s are reused by the API across different flows with a
// different meaning per flow (e.g. INVALID_CREDENTIALS means "wrong login
// password" on /auth/staff/login but "wrong current password" on
// /auth/change-password; NOT_FOUND means "staff account" vs. "product"). These
// overrides apply only when the caller passes the matching `context`; every
// other call site keeps the default copy above unchanged.
const CONTEXT_ERROR_COPY: Record<string, Record<string, string>> = {
  changePassword: {
    INVALID_CREDENTIALS: "Your current password isn't right.",
  },
  catalog: {
    NOT_FOUND: "That couldn't be found — it may have been removed.",
  },
  releases: {
    NOT_FOUND: "That release note couldn't be found.",
  },
  orders: {
    NOT_FOUND: "That order couldn't be found.",
    VALIDATION: "Enter a reason before cancelling.",
  },
  featureFlags: {
    NOT_FOUND: "That flag isn't registered in code — ask an engineer to add it first.",
  },
  courier: {
    NOT_FOUND: "No courier booking exists for this order yet.",
  },
  coupons: {
    NOT_FOUND: "That coupon couldn't be found — it may have been removed.",
    CONFLICT: "A coupon with that code already exists.",
  },
  deliveryZones: {
    NOT_FOUND: "That delivery zone couldn't be found — it may have been removed.",
  },
  paymentCredentials: {
    NOT_FOUND: "That credential isn't recognised — ask an engineer to add it first.",
    VALIDATION: "Enter a value, or leave it blank and skip saving to keep the existing one.",
  },
  messageTemplates: {
    NOT_FOUND: "That template or channel isn't available for this message.",
  },
  reports: {
    VALIDATION: "Check the date range — 'from' must be on or before 'to'.",
  },
  banners: {
    NOT_FOUND: "That banner couldn't be found — it may have been removed already.",
  },
  homeLayout: {
    VALIDATION: "Every home section must appear exactly once — reload and try again.",
  },
  blocklist: {
    CONFLICT: "That phone number is already blocklisted.",
    NOT_FOUND: "That phone number isn't blocklisted — it may have already been removed.",
    VALIDATION: "Enter a valid Bangladeshi phone number and a reason.",
  },
};

export function copyForErrorCode(code: string | undefined, context?: keyof typeof CONTEXT_ERROR_COPY): string {
  if (!code) return GENERIC_ERROR_MESSAGE;
  const override = context ? CONTEXT_ERROR_COPY[context]?.[code] : undefined;
  if (override) return override;
  return ERROR_COPY[code] ?? GENERIC_ERROR_MESSAGE;
}

// Codes whose DomainError message (apps/api/src/modules/catalog/domain/catalog.errors.ts)
// is itself the specific, admin-facing copy — e.g. "Cannot publish: missing
// at least one image; missing bilingual title/description" or the matched
// blocked brand term — so we show it as-is instead of a generic fallback.
const PASS_THROUGH_MESSAGE_CODES = new Set([
  "PUBLISH_BLOCKED",
  "BRAND_NAME_BLOCKED",
  "VARIANT_HAS_OPEN_RESERVATIONS",
  // Coupon domain errors (specs/coupons.md) already carry specific,
  // admin-facing text — e.g. the ৳ minimum-order amount, or "not yet
  // started"/"expired" — so show them as-is instead of a generic fallback.
  "COUPON_NOT_FOUND",
  "COUPON_INACTIVE",
  "COUPON_OUTSIDE_VALIDITY_WINDOW",
  "COUPON_MIN_ORDER_NOT_MET",
  "COUPON_SCOPE_MISMATCH",
  "COUPON_USAGE_LIMIT_REACHED",
  "COUPON_PER_CUSTOMER_LIMIT_REACHED",
]);

/**
 * Like copyForErrorCode, but takes the whole ApiError so it can special-case
 * a 403 (role-gated write the signed-in staff member can't perform) and the
 * catalog domain errors above whose message is already the right copy.
 */
export function copyForApiError(
  error: { status: number; code?: string; message: string },
  context?: keyof typeof CONTEXT_ERROR_COPY
): string {
  if (error.status === 403) return FORBIDDEN_MESSAGE;
  if (error.code && PASS_THROUGH_MESSAGE_CODES.has(error.code)) return error.message;
  return copyForErrorCode(error.code, context);
}
