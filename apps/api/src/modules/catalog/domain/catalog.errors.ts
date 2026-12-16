import { DomainError } from "../../shared/domain/domain-error";

/** specs/catalog.md #3: publish is rejected with the specific reasons, not a generic failure. */
export class PublishBlockedError extends DomainError {
  readonly code = "PUBLISH_BLOCKED";
  constructor(readonly reasons: readonly string[]) {
    super(`Cannot publish: ${reasons.join("; ")}`);
  }
}

/** specs/catalog.md #5: the matched term is shown to the admin, not hidden behind a generic error. */
export class BrandNameBlockedError extends DomainError {
  readonly code = "BRAND_NAME_BLOCKED";
  constructor(readonly matchedTerm: string) {
    super(`Blocked brand term matched: "${matchedTerm}"`);
  }
}

export class SkuAlreadyExistsError extends DomainError {
  readonly code = "SKU_ALREADY_EXISTS";
  constructor(sku: string) {
    super(`SKU "${sku}" is already in use.`);
  }
}

export class SlugAlreadyExistsError extends DomainError {
  readonly code = "SLUG_ALREADY_EXISTS";
  constructor(slug: string) {
    super(`Slug "${slug}" is already in use.`);
  }
}

/** specs/catalog.md #9: a published product's slug cannot be changed without unpublish/republish. */
export class SlugImmutableError extends DomainError {
  readonly code = "SLUG_IMMUTABLE";
  constructor() {
    super("A published product's slug cannot be changed. Unpublish it first.");
  }
}

/** specs/catalog.md #13 and Edge cases. */
export class VariantHasOpenReservationsError extends DomainError {
  readonly code = "VARIANT_HAS_OPEN_RESERVATIONS";
  constructor(readonly openCount: number) {
    super(`This variant has ${openCount} unit(s) reserved by open orders; resolve them first.`);
  }
}

/** specs/catalog.md Edge cases: a chart can only be deleted once nothing references it. */
export class SizeChartInUseError extends DomainError {
  readonly code = "SIZE_CHART_IN_USE";
  constructor(readonly referencingProductCount: number) {
    super(`This size chart is used by ${referencingProductCount} product(s); unlink them first.`);
  }
}
