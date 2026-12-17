import type { OrderLineRequest } from "./ordering.types";

/**
 * specs/checkout.md #7: "the same set of SKU+size+quantity lines". We key
 * by variantId+quantity rather than sku+size+quantity — a variantId already
 * uniquely identifies one sku+size pair (Catalog's invariant), so this is
 * the same comparison without a second round trip to Catalog just to
 * re-derive sku/size for lines we already have variantIds for.
 */
export type LineSignature = ReadonlySet<string>;

export function buildLineSignature(lines: readonly OrderLineRequest[]): LineSignature {
  return new Set(lines.map((line) => `${line.variantId}:${line.quantity}`));
}

/** Set equality: same size, every element present in both. */
export function lineSignaturesMatch(a: LineSignature, b: LineSignature): boolean {
  if (a.size !== b.size) return false;
  for (const entry of a) {
    if (!b.has(entry)) return false;
  }
  return true;
}
