import Link from "next/link";
import { Container } from "./ui/container";
import type { Category } from "@/lib/catalog-api";

/**
 * specs/merchandising.md #5: the six fixed R1 categories as a visual grid —
 * categories have no image field in Catalog (specs/catalog.md's `categories`
 * table is id/slug/name only), so these are on-brand colour tiles rather
 * than invented stock photography, each linking to its filtered listing.
 */
const TILE_STYLES = [
  "bg-midnight text-white",
  "bg-deep-orchid text-white",
  "bg-violet text-white",
  "bg-petal text-midnight",
  "bg-midnight text-white",
  "bg-deep-orchid text-white",
] as const;

export function CategoryGrid({ categories }: { categories: readonly Category[] }) {
  if (categories.length === 0) return null;

  return (
    <section aria-labelledby="shop-by-category" className="py-10 sm:py-14">
      <Container>
        <h2 id="shop-by-category" className="font-heading text-xl text-midnight sm:text-2xl">
          Shop by category
        </h2>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {categories.map((category, index) => (
            <li key={category.id}>
              <Link
                href={`/products?category=${category.slug}`}
                className={`flex min-h-[96px] items-end rounded-lg p-4 font-heading text-base tracking-wide transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
                  TILE_STYLES[index % TILE_STYLES.length]
                }`}
              >
                {category.nameEn}
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
