/**
 * Base class for errors raised by domain/application code. Interface-layer
 * controllers catch these and map them to HTTP responses; domain code never
 * imports an HTTP status code or a Nest exception type (ports/adapters).
 */
export abstract class DomainError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundDomainError extends DomainError {
  readonly code = "NOT_FOUND";
}

export class ConflictDomainError extends DomainError {
  readonly code = "CONFLICT";
}

export class ValidationDomainError extends DomainError {
  readonly code = "VALIDATION";
}

/** A feature-flagged capability is currently turned off (specs/feature-flags.md) — not a client input error. */
export class FeatureDisabledDomainError extends DomainError {
  readonly code = "FEATURE_DISABLED";
}
