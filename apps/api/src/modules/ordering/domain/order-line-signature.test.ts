import { describe, expect, it } from "bun:test";
import { buildLineSignature, lineSignaturesMatch } from "./order-line-signature";

describe("buildLineSignature / lineSignaturesMatch", () => {
  it("matches identical line sets regardless of order", () => {
    const a = buildLineSignature([
      { variantId: "v1", quantity: 2 },
      { variantId: "v2", quantity: 1 },
    ]);
    const b = buildLineSignature([
      { variantId: "v2", quantity: 1 },
      { variantId: "v1", quantity: 2 },
    ]);
    expect(lineSignaturesMatch(a, b)).toBe(true);
  });

  it("does not match when a quantity differs", () => {
    const a = buildLineSignature([{ variantId: "v1", quantity: 2 }]);
    const b = buildLineSignature([{ variantId: "v1", quantity: 3 }]);
    expect(lineSignaturesMatch(a, b)).toBe(false);
  });

  it("does not match when the variant set differs", () => {
    const a = buildLineSignature([{ variantId: "v1", quantity: 2 }]);
    const b = buildLineSignature([{ variantId: "v2", quantity: 2 }]);
    expect(lineSignaturesMatch(a, b)).toBe(false);
  });

  it("does not match a subset", () => {
    const a = buildLineSignature([
      { variantId: "v1", quantity: 1 },
      { variantId: "v2", quantity: 1 },
    ]);
    const b = buildLineSignature([{ variantId: "v1", quantity: 1 }]);
    expect(lineSignaturesMatch(a, b)).toBe(false);
  });
});
