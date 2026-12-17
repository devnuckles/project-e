import { DomainError } from "../../shared/domain/domain-error";

/** specs/checkout.md Edge cases: "District/thana not in the maintained list ... → checkout blocks with a clear message." */
export class UnsupportedDeliveryZoneError extends DomainError {
  readonly code = "UNSUPPORTED_DELIVERY_ZONE";
  constructor(district: string, thana: string) {
    super(`"${district} / ${thana}" is not a supported delivery area yet.`);
  }
}

/** specs/checkout.md Edge cases: "a zone with COD disabled → checkout blocks." */
export class CodNotAvailableError extends DomainError {
  readonly code = "COD_NOT_AVAILABLE";
  constructor() {
    super("Cash on delivery is not available for this area; choose an online payment method.");
  }
}

/**
 * specs/checkout.md #6: an advance-required zone can't be paid COD-only.
 * "online" (full prepay) also satisfies the advance requirement since it
 * pays the whole order online anyway — see place-order.ts's docblock for
 * the full reasoning on how advance payment is actually sequenced.
 */
export class AdvancePaymentRequiredError extends DomainError {
  readonly code = "ADVANCE_PAYMENT_REQUIRED";
  constructor() {
    super("This delivery area requires the delivery charge to be paid online; choose advance or online payment.");
  }
}

/** Server-side re-validation (checkout.md Edge cases: "server always recomputes price and stock at submit time"). */
export class VariantNotPurchasableError extends DomainError {
  readonly code = "VARIANT_NOT_PURCHASABLE";
  constructor(variantId: string) {
    super(`Variant ${variantId} no longer exists or is not currently purchasable.`);
  }
}

/** specs/checkout.md #13: mandatory terms+return-policy consent. */
export class ConsentRequiredError extends DomainError {
  readonly code = "CONSENT_REQUIRED";
  constructor() {
    super("Terms and return-policy consent is required to place an order.");
  }
}

/** AGENTS.md/checkout.md #14: rate limits per IP and per phone on checkout-submit (and per IP on quote/tracking). */
export class RateLimitedError extends DomainError {
  readonly code = "RATE_LIMITED";
  constructor() {
    super("Too many attempts. Please try again shortly.");
  }
}

/** GET /orders/:order_number?phone= — never distinguishes "no such order" from "wrong phone" (ownership check, no enumeration). */
export class OrderNotFoundError extends DomainError {
  readonly code = "ORDER_NOT_FOUND";
  constructor() {
    super("Order not found.");
  }
}

/** POST /payments/sslcommerz/init guard: only a still-payable, still-pending order may start a new payment session. */
export class OrderNotPayableError extends DomainError {
  readonly code = "ORDER_NOT_PAYABLE";
  constructor(reason: string) {
    super(`This order cannot accept a new payment right now: ${reason}.`);
  }
}
