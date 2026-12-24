import { ValidationDomainError } from "../../shared/domain/domain-error";

// Same two formats and normalization target as ordering/domain/phone.ts
// (+8801XXXXXXXXX) — kept as its own small copy rather than an import across
// bounded contexts, per this project's "independent gate at every layer"
// convention (see that file's own docblock for the reasoning).
const LOCAL_FORMAT = /^01[3-9]\d{8}$/;
const INTL_FORMAT = /^(?:\+880|880)1[3-9]\d{8}$/;

/** Throws ValidationDomainError for anything that isn't a valid Bangladeshi mobile number. */
export function normalizeBangladeshiPhone(raw: string): string {
  const trimmed = raw.trim();
  if (LOCAL_FORMAT.test(trimmed)) {
    return `+880${trimmed.slice(1)}`;
  }
  if (INTL_FORMAT.test(trimmed)) {
    const nationalNumber = trimmed.replace(/^\+?880/, "");
    return `+880${nationalNumber}`;
  }
  throw new ValidationDomainError(
    `"${raw}" is not a valid Bangladeshi mobile number. Expected 01[3-9]XXXXXXXX or +8801[3-9]XXXXXXXX.`
  );
}
