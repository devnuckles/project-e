import { describe, expect, it } from "bun:test";
import { Money } from "./money";

describe("Money", () => {
  it("rejects non-integer poisha", () => {
    expect(() => Money.fromPoisha(10.5)).toThrow(TypeError);
  });

  it("rejects negative poisha", () => {
    expect(() => Money.fromPoisha(-1)).toThrow(RangeError);
  });

  it("adds and subtracts without float drift", () => {
    const a = Money.fromPoisha(129000);
    const b = Money.fromPoisha(150);
    expect(a.add(b).toPoisha()).toBe(129150);
    expect(a.subtract(b).toPoisha()).toBe(128850);
  });

  it("rejects a negative or fractional multiply factor", () => {
    const money = Money.fromPoisha(100);
    expect(() => money.multiply(-1)).toThrow(RangeError);
    expect(() => money.multiply(1.5)).toThrow(RangeError);
  });

  it("formats whole and fractional taka", () => {
    expect(Money.fromPoisha(129000).formatTaka()).toBe("৳1,290");
    expect(Money.fromPoisha(129050).formatTaka()).toBe("৳1,290.50");
  });

  it("compares equality and ordering", () => {
    expect(Money.fromPoisha(100).equals(Money.fromPoisha(100))).toBe(true);
    expect(Money.fromPoisha(200).isGreaterThan(Money.fromPoisha(100))).toBe(true);
  });
});
