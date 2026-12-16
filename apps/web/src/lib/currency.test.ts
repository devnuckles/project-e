import { describe, expect, it } from "bun:test";
import { formatTaka } from "./currency";

describe("formatTaka", () => {
  it("formats whole taka with a thousands separator", () => {
    expect(formatTaka(129000)).toBe("৳1,290");
  });

  it("rejects non-integer poisha", () => {
    expect(() => formatTaka(129.5)).toThrow(TypeError);
  });
});
