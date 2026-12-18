import { describe, expect, test } from "bun:test";
import { dhakaDateStringBounds, dhakaDayBounds, toDhakaDateString } from "./dhaka-time";

describe("dhakaDayBounds", () => {
  test("an instant just before Dhaka midnight falls in the earlier day", () => {
    // 2026-12-18 23:59:59 Dhaka = 2026-12-18 17:59:59 UTC.
    const now = new Date("2026-12-18T17:59:59.000Z");
    const { start, end } = dhakaDayBounds(now);
    // Dhaka midnight 2026-12-18 00:00:00+06:00 = 2026-12-17T18:00:00Z.
    expect(start.toISOString()).toBe("2026-12-17T18:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-18T18:00:00.000Z");
    expect(now >= start && now < end).toBe(true);
  });

  test("an instant exactly at Dhaka midnight falls in the new day", () => {
    // 2026-12-19 00:00:00 Dhaka = 2026-12-18 18:00:00 UTC.
    const now = new Date("2026-12-18T18:00:00.000Z");
    const { start, end } = dhakaDayBounds(now);
    expect(start.toISOString()).toBe("2026-12-18T18:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-19T18:00:00.000Z");
    expect(now >= start && now < end).toBe(true);
  });

  test("end of one day equals start of the next", () => {
    const a = dhakaDayBounds(new Date("2026-01-01T00:00:00.000Z"));
    const b = dhakaDayBounds(new Date(a.end.getTime()));
    expect(b.start.getTime()).toBe(a.end.getTime());
  });
});

describe("dhakaDateStringBounds / toDhakaDateString", () => {
  test("round-trips a date string through dhakaDayBounds' own bounds", () => {
    const { start } = dhakaDateStringBounds("2026-12-18");
    expect(toDhakaDateString(start)).toBe("2026-12-18");
  });

  test("matches dhakaDayBounds for 'now' on the same calendar date", () => {
    const now = new Date("2026-12-18T10:00:00.000Z");
    const fromNow = dhakaDayBounds(now);
    const fromString = dhakaDateStringBounds(toDhakaDateString(now));
    expect(fromString.start.toISOString()).toBe(fromNow.start.toISOString());
    expect(fromString.end.toISOString()).toBe(fromNow.end.toISOString());
  });
});
