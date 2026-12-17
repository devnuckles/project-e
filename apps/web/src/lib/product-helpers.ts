import { formatTaka } from "@queens-export/shared";

export function productTitle(product: { titleEn: string | null; titleBn: string | null }): string {
  return product.titleEn ?? product.titleBn ?? "Untitled product";
}

/** "৳990" when every variant shares a price, "৳990–৳1,290" across a range. */
export function priceRangeLabel(variants: readonly { pricePoisha: number }[]): string {
  if (variants.length === 0) return "";
  const prices = variants.map((v) => v.pricePoisha);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatTaka(min) : `${formatTaka(min)}–${formatTaka(max)}`;
}
