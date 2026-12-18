import type { ProductBadges as ProductBadgesData } from "@/lib/product-helpers";

/**
 * specs/merchandising.md #4: at most the badges that are true, stacked
 * top-left so they never cover the garment's centre third — small, on-brand
 * pills, never a numeric/percentile claim beyond a real price difference.
 */
export function ProductBadges({ badges, className }: { badges: ProductBadgesData; className?: string }) {
  if (!badges.isNew && !badges.isBestseller && badges.saleDiscountPercent === null) {
    return null;
  }

  return (
    <div className={`pointer-events-none absolute left-2 top-2 z-10 flex flex-col items-start gap-1 ${className ?? ""}`}>
      {badges.isNew ? (
        <span className="rounded bg-violet px-2 py-0.5 text-[11px] font-medium tracking-wide text-white">New</span>
      ) : null}
      {badges.isBestseller ? (
        <span className="rounded bg-deep-orchid px-2 py-0.5 text-[11px] font-medium tracking-wide text-white">
          Bestseller
        </span>
      ) : null}
      {badges.saleDiscountPercent !== null ? (
        <span className="rounded bg-midnight px-2 py-0.5 text-[11px] font-medium tracking-wide text-white">
          Sale -{badges.saleDiscountPercent}%
        </span>
      ) : null}
    </div>
  );
}
