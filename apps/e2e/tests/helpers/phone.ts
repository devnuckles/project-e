/**
 * apps/api's checkout rate limiter (`CHECKOUT_RATE_LIMIT_MAX_ATTEMPTS`,
 * default 10 per 15-minute window) is keyed per-phone as well as per-IP —
 * a fixed phone number would exhaust its own bucket after a handful of
 * local reruns within the same window, failing with "Too many attempts"
 * even though nothing is actually broken. One random valid number per run
 * sidesteps that (the shared per-IP bucket still applies, same as a real
 * deployment).
 *
 * Valid per both validators a real checkout request passes through
 * (apps/web/src/lib/validation/auth.ts's client-side BD_PHONE_REGEX and
 * apps/api/src/modules/ordering/domain/phone.ts's domain-level
 * normalizeBangladeshiPhone — see customer-checkout.spec.ts's docblock for
 * why those two disagree on bare-national forms and why the full
 * "+880"-prefixed international form is the one shape both accept).
 */
export function randomBangladeshiPhone(): string {
  const secondDigit = String(Math.floor(Math.random() * 7) + 3); // 3-9
  const rest = String(Math.floor(Math.random() * 1e8)).padStart(8, "0");
  return `+8801${secondDigit}${rest}`;
}
