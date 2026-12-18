import { formatTaka } from "@queens-export/shared";

export function productTitle(product: { titleEn: string | null; titleBn: string | null }): string {
  return product.titleEn ?? product.titleBn ?? "Untitled product";
}

/**
 * specs/seo.md #4: whether a media URL is a real, fetchable photo rather
 * than the `LoggingMediaStorage` stand-in's `about:blank#not-configured-...`
 * placeholder — same test `ProductImage` uses, shared here so Open
 * Graph/JSON-LD never hand Facebook's crawler a non-fetchable image URL.
 */
export function isRealPhotoUrl(url: string): boolean {
  return /^https?:\/\//.test(url);
}

/** "৳990" when every variant shares a price, "৳990–৳1,290" across a range. */
export function priceRangeLabel(variants: readonly { pricePoisha: number }[]): string {
  if (variants.length === 0) return "";
  const prices = variants.map((v) => v.pricePoisha);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatTaka(min) : `${formatTaka(min)}–${formatTaka(max)}`;
}

/**
 * specs/merchandising.md #3: configurable window, not hardcoded in the UI —
 * default 14 days matches the spec's example.
 */
export const NEW_ARRIVAL_WINDOW_DAYS = Number(process.env.NEXT_PUBLIC_NEW_ARRIVAL_WINDOW_DAYS ?? "14");

export function isWithinNewArrivalWindow(publishedAt: string | null, now: Date = new Date()): boolean {
  if (!publishedAt) return false;
  const ageMs = now.getTime() - new Date(publishedAt).getTime();
  return ageMs >= 0 && ageMs <= NEW_ARRIVAL_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * specs/merchandising.md #2: a real, honest discount computed at read time —
 * never stored, never invented. Returns null when there's nothing genuine to
 * show (no compare-at price, or a compare-at price that isn't actually
 * higher than the real price).
 */
export function saleDiscountPercent(variant: { pricePoisha: number; compareAtPricePoisha: number | null }): number | null {
  const compareAt = variant.compareAtPricePoisha;
  if (compareAt === null || compareAt <= variant.pricePoisha) return null;
  return Math.round(((compareAt - variant.pricePoisha) / compareAt) * 100);
}

/** specs/merchandising.md #2: the single largest genuine discount across a product's variants, for the one card-level badge. */
export function bestSaleDiscountPercent(
  variants: readonly { pricePoisha: number; compareAtPricePoisha: number | null }[]
): number | null {
  const percents = variants.map(saleDiscountPercent).filter((p): p is number => p !== null);
  return percents.length > 0 ? Math.max(...percents) : null;
}

export interface ProductBadges {
  readonly isNew: boolean;
  readonly isBestseller: boolean;
  readonly saleDiscountPercent: number | null;
}

/** specs/merchandising.md #1-#4: the full set of badges a product card/detail page may honestly show. */
export function computeProductBadges(
  product: { featured: boolean; publishedAt: string | null },
  variants: readonly { pricePoisha: number; compareAtPricePoisha: number | null }[]
): ProductBadges {
  return {
    isNew: isWithinNewArrivalWindow(product.publishedAt),
    isBestseller: product.featured,
    saleDiscountPercent: bestSaleDiscountPercent(variants),
  };
}
