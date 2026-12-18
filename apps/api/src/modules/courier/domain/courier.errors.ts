import { DomainError } from "../../shared/domain/domain-error";

/** spec #1: booking is only possible for a `packed` order. */
export class OrderNotPackedError extends DomainError {
  readonly code = "ORDER_NOT_PACKED";
  constructor(currentStatus: string) {
    super(`This order is "${currentStatus}", not "packed" — it cannot be booked with a courier yet.`);
  }
}

/** spec #6/test case 10: a unique-constraint-backed guard against a double booking. */
export class AlreadyBookedError extends DomainError {
  readonly code = "ALREADY_BOOKED";
  constructor() {
    super("This order already has an active courier booking.");
  }
}

/** spec Edge cases: "District has no configured default courier" and no explicit override was given. */
export class UnknownDistrictCourierError extends DomainError {
  readonly code = "UNKNOWN_DISTRICT_COURIER";
  constructor(district: string) {
    super(`No default courier is configured for "${district}" — choose a courier explicitly to book this order.`);
  }
}

/** A booking/refresh/label action referenced an order_id with no courier_bookings row yet. */
export class BookingNotFoundError extends DomainError {
  readonly code = "NOT_FOUND";
  constructor() {
    super("No courier booking exists for this order yet.");
  }
}

/** Surfaced when a gateway call itself fails (timeout, 5xx, stand-in's own simulated failure path). */
export class CourierGatewayError extends DomainError {
  readonly code = "COURIER_GATEWAY_ERROR";
  constructor(courier: string, reason: string) {
    super(`${courier} booking/refresh failed: ${reason}`);
  }
}

/** Security notes: "webhook endpoints are rate-limited". Reuses the existing RATE_LIMITED→429 mapping (apps/api/src/common/filters/all-exceptions.filter.ts), which is keyed by `code`, not by which module threw it. */
export class WebhookRateLimitedError extends DomainError {
  readonly code = "RATE_LIMITED";
  constructor() {
    super("Too many webhook calls — try again shortly.");
  }
}

/** Security notes: "verification failures are logged and the request rejected" (invalid/missing Steadfast bearer token). */
export class InvalidWebhookTokenError extends DomainError {
  readonly code = "INVALID_WEBHOOK_TOKEN";
  constructor() {
    super("Invalid or missing webhook token.");
  }
}
