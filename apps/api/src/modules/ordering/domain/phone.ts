import { ValidationDomainError } from "../../shared/domain/domain-error";

// specs/checkout.md #3: accept `01[3-9]XXXXXXXX` (11 digits, local format)
// or `+8801[3-9]XXXXXXXX` (E.164-ish); normalize to `+8801XXXXXXXXX`. Kept
// as a small pure domain function (no NestJS, no I/O) so it's testable in
// isolation and so it's a second, independent gate behind the DTO's
// `class-validator` regex (identity/interface/dto/customer-otp.dto.ts has
// its own copy of the same pattern at the HTTP boundary) — per this
// project's "every field validated at the boundary, regardless of
// client-side checks" convention, the domain layer never trusts that the
// DTO layer was the only gate a request passed through (e.g. a future
// internal caller — staff manual order entry, the AI agent — may construct
// a PlaceOrderInput directly, bypassing the HTTP DTO entirely).
const LOCAL_FORMAT = /^01[3-9]\d{8}$/;
const INTL_FORMAT = /^(?:\+880|880)1[3-9]\d{8}$/;

export function isValidBangladeshiPhone(raw: string): boolean {
  const trimmed = raw.trim();
  return LOCAL_FORMAT.test(trimmed) || INTL_FORMAT.test(trimmed);
}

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
