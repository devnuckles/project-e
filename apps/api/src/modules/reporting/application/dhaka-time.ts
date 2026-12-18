/**
 * specs/dashboard-reports.md's "today" boundary: Bangladesh is a fixed
 * UTC+6 offset with no daylight-saving (abolished in 2010), so this never
 * needs a real timezone database — a plain minute offset is exact and
 * trivially unit-testable, unlike `Intl`/ICU-based conversions.
 */
const DHAKA_OFFSET_MINUTES = 6 * 60;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

export interface DateRange {
  /** Inclusive start, as a UTC instant. */
  readonly start: Date;
  /** Exclusive end, as a UTC instant. */
  readonly end: Date;
}

/**
 * The `[start, end)` UTC-instant range covering the Dhaka calendar day that
 * `now` falls in — e.g. for any `now` on 2026-12-18 Dhaka time, `start` is
 * the UTC instant of 2026-12-18 00:00:00+06:00 and `end` is 2026-12-19's.
 */
export function dhakaDayBounds(now: Date): DateRange {
  // Shift `now` by the offset, then read its UTC calendar fields — this is
  // exactly "what date/time is it in Dhaka right now", expressed without a
  // timezone database.
  const dhakaLocal = new Date(now.getTime() + DHAKA_OFFSET_MINUTES * MS_PER_MINUTE);
  const year = dhakaLocal.getUTCFullYear();
  const month = dhakaLocal.getUTCMonth();
  const day = dhakaLocal.getUTCDate();

  // Midnight on that Dhaka calendar date, expressed as a UTC instant: take
  // "that date at 00:00" as if it were already UTC, then subtract the
  // offset to get the real UTC instant 6 hours earlier.
  const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - DHAKA_OFFSET_MINUTES * MS_PER_MINUTE);
  const end = new Date(start.getTime() + MS_PER_DAY);
  return { start, end };
}

/**
 * Parses a `YYYY-MM-DD` calendar date (as sent by the Sales report's
 * `from`/`to` query params) as a Dhaka calendar date and returns its
 * `[start, end)` UTC-instant range — same semantics as `dhakaDayBounds`,
 * but for an explicit date rather than "now".
 */
export function dhakaDateStringBounds(isoDate: string): DateRange {
  const parts = isoDate.split("-").map(Number);
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - DHAKA_OFFSET_MINUTES * MS_PER_MINUTE);
  const end = new Date(start.getTime() + MS_PER_DAY);
  return { start, end };
}

/** `YYYY-MM-DD` for a UTC instant, read as a Dhaka calendar date — the inverse of the above, used to default/label date ranges. */
export function toDhakaDateString(instant: Date): string {
  const dhakaLocal = new Date(instant.getTime() + DHAKA_OFFSET_MINUTES * MS_PER_MINUTE);
  const year = dhakaLocal.getUTCFullYear();
  const month = String(dhakaLocal.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dhakaLocal.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
