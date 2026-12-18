import { ProductCard } from "./product-card";
import type { ProductListing } from "@/lib/catalog-api";

/**
 * specs/merchandising.md #5: native horizontal scroll (overflow-x-auto +
 * snap-x), no JS carousel library — keeps the home page's initial JS within
 * the PRD's ~200KB budget. Renders nothing when empty (never an empty rail
 * or padded with non-matching products — specs/merchandising.md Edge cases).
 */
export function ProductRail({
  title,
  listings,
}: {
  title: string;
  listings: readonly ProductListing[];
}) {
  if (listings.length === 0) return null;

  return (
    <section aria-label={title} className="mx-auto max-w-5xl px-4 py-8">
      <h2 className="font-heading text-xl text-midnight">{title}</h2>
      <ul className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
        {listings.map((listing) => (
          <li key={listing.product.id} className="w-40 shrink-0 snap-start sm:w-48">
            <ProductCard listing={listing} />
          </li>
        ))}
      </ul>
    </section>
  );
}
