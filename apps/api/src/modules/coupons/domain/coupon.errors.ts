import { DomainError } from "../../shared/domain/domain-error";

/**
 * specs/coupons.md #3: "returns the *specific* reason on failure (never a
 * generic 'invalid code,' so staff support can explain it and the admin UI
 * can show it accurately)." Each check in #3's ordered list gets its own
 * error/message. All are mapped to 422 in all-exceptions.filter.ts's
 * DOMAIN_ERROR_STATUS — a rejected-but-not-malformed coupon attempt, same
 * reasoning this codebase already uses for UNSUPPORTED_DELIVERY_ZONE/
 * COD_NOT_AVAILABLE/ADVANCE_PAYMENT_REQUIRED (checkout's own "the request
 * was well-formed, the business rule just said no" class).
 */
export class CouponNotFoundError extends DomainError {
  readonly code = "COUPON_NOT_FOUND";
  constructor() {
    super("Coupon code not found.");
  }
}

export class CouponInactiveError extends DomainError {
  readonly code = "COUPON_INACTIVE";
  constructor() {
    super("This coupon is no longer active.");
  }
}

export class CouponOutsideValidityWindowError extends DomainError {
  readonly code = "COUPON_OUTSIDE_VALIDITY_WINDOW";
  constructor(reason: "not_started" | "expired") {
    super(reason === "expired" ? "This coupon has expired." : "This coupon isn't active yet.");
  }
}

export class CouponMinOrderNotMetError extends DomainError {
  readonly code = "COUPON_MIN_ORDER_NOT_MET";
  constructor(minOrderPoisha: number) {
    super(`This coupon requires a minimum order of ৳${(minOrderPoisha / 100).toLocaleString("en-US")}.`);
  }
}

/** specs/coupons.md Edge cases: "rejected with 'this code doesn't apply to the items in your cart,' not a generic invalid-code message." */
export class CouponScopeMismatchError extends DomainError {
  readonly code = "COUPON_SCOPE_MISMATCH";
  constructor() {
    super("This code doesn't apply to the items in your cart.");
  }
}

/** specs/coupons.md Security notes: "'limit reached' is fine; '47/50 used' is not" — this message never includes the actual counts. */
export class CouponUsageLimitReachedError extends DomainError {
  readonly code = "COUPON_USAGE_LIMIT_REACHED";
  constructor() {
    super("This coupon has reached its usage limit.");
  }
}

export class CouponPerCustomerLimitReachedError extends DomainError {
  readonly code = "COUPON_PER_CUSTOMER_LIMIT_REACHED";
  constructor() {
    super("You've already used this coupon the maximum number of times allowed.");
  }
}
