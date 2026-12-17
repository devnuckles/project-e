import Link from "next/link";
import type { Category } from "@/lib/catalog-api";

const TAB_BASE =
  "min-h-[44px] shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid";
const TAB_ACTIVE = "border-deep-orchid bg-deep-orchid text-white";
const TAB_INACTIVE = "border-midnight/20 text-midnight hover:border-deep-orchid hover:text-deep-orchid";

/** Server-rendered category tabs — full navigation via <Link>, no client JS needed. */
export function CategoryFilterNav({
  categories,
  activeSlug,
}: {
  categories: readonly Category[];
  activeSlug?: string;
}) {
  return (
    <nav aria-label="Filter by category" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      <Link href="/products" aria-current={!activeSlug ? "page" : undefined} className={`${TAB_BASE} ${!activeSlug ? TAB_ACTIVE : TAB_INACTIVE}`}>
        All
      </Link>
      {categories.map((category) => {
        const isActive = category.slug === activeSlug;
        return (
          <Link
            key={category.id}
            href={`/products?category=${category.slug}`}
            aria-current={isActive ? "page" : undefined}
            className={`${TAB_BASE} ${isActive ? TAB_ACTIVE : TAB_INACTIVE}`}
          >
            {category.nameEn}
          </Link>
        );
      })}
    </nav>
  );
}
