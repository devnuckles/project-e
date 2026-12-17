import { describe, expect, it } from "bun:test";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import { isValidBangladeshiPhone, normalizeBangladeshiPhone } from "./phone";

describe("normalizeBangladeshiPhone / isValidBangladeshiPhone", () => {
  it("normalizes the local 11-digit format", () => {
    expect(normalizeBangladeshiPhone("01712345678")).toBe("+8801712345678");
  });

  it("normalizes +880 and bare 880 international formats", () => {
    expect(normalizeBangladeshiPhone("+8801712345678")).toBe("+8801712345678");
    expect(normalizeBangladeshiPhone("8801712345678")).toBe("+8801712345678");
  });

  it("trims surrounding whitespace before validating", () => {
    expect(normalizeBangladeshiPhone("  01712345678  ")).toBe("+8801712345678");
  });

  it("accepts every valid operator-prefix digit 3-9", () => {
    for (const digit of ["3", "4", "5", "6", "7", "8", "9"]) {
      expect(isValidBangladeshiPhone(`01${digit}12345678`)).toBe(true);
    }
  });

  // specs/checkout.md test case 5.
  it("rejects a 10-digit number", () => {
    expect(isValidBangladeshiPhone("0171234567")).toBe(false);
    expect(() => normalizeBangladeshiPhone("0171234567")).toThrow(ValidationDomainError);
  });

  it("rejects a 12-digit number", () => {
    expect(isValidBangladeshiPhone("017123456789")).toBe(false);
    expect(() => normalizeBangladeshiPhone("017123456789")).toThrow(ValidationDomainError);
  });

  it("rejects a non-numeric string", () => {
    expect(isValidBangladeshiPhone("not-a-phone")).toBe(false);
    expect(() => normalizeBangladeshiPhone("not-a-phone")).toThrow(ValidationDomainError);
  });

  it("rejects an invalid second digit (0-2)", () => {
    expect(isValidBangladeshiPhone("01212345678")).toBe(false);
  });
});
