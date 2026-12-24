import Link from "next/link";
import type { Metadata } from "next";
import { friendlyErrorMessage } from "@/lib/error-messages";
import { fetchCategories, fetchProducts, type Category, type ProductListing } from "@/lib/catalog-api";
import { CategoryFilterNav } from "@/components/category-filter-nav";
import { ProductCard } from "@/components/product-card";
import { PaginationNav } from "@/components/pagination-nav";
import { Container } from "@/components/ui/container";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * specs/seo.md #2, #3: a canonical per resolved category (not the bare
 * /products URL) so search engines don't see every filtered view as a
 * duplicate of the unfiltered listing — the plain /products listing's own
 * canonical is itself.
 */
export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const sp = await searchParams;
  const categorySlug = firstValue(sp.category);
  if (!categorySlug) {
    return {
      title: "Shop",
      description: "Browse export-quality jeans, palazzo, tees, shirts and tops from Queen's Export.",
      alternates: { canonical: "/products" },
      openGraph: { title: "Shop", description: "Browse export-quality jeans, palazzo, tees, shirts and tops.", url: "/products" },
    };
  }

  try {
    const categories = await fetchCategories();
    const category = categories.find((c) => c.slug === categorySlug);
    if (!category) {
      return { title: "Shop", alternates: { canonical: "/products" } };
    }
    const title = `${category.nameEn} — Queen's Export`;
    const description = `Shop ${category.nameEn.toLowerCase()} — export-quality, QC-passed, cash on delivery.`;
    const canonicalPath = `/products?category=${category.slug}`;
    return {
      title,
      description,
      alternates: { canonical: canonicalPath },
      openGraph: { title, description, url: canonicalPath },
    };
  } catch {
    // Best-effort — the page body's own error state covers the user-visible failure.
    return { title: "Shop", alternates: { canonical: "/products" } };
  }
}

function SortLinks({ categorySlug, sort }: { categorySlug?: string; sort?: SortValue }) {
  return (
    <div className="flex gap-1 text-sm">
      {SORT_OPTIONS.map((option) => {
        const params = new URLSearchParams();
        if (categorySlug) params.set("category", categorySlug);
        if (option.value !== "newest") params.set("sort", option.value);
        const qs = params.toString();
        const isActive = (sort ?? "newest") === option.value;
        return (
          <Link
            key={option.value}
            href={qs ? `/products?${qs}` : "/products"}
            aria-current={isActive ? "true" : undefined}
            className={`min-h-[44px] rounded-md px-3 py-2 font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
              isActive ? "text-deep-orchid" : "text-midnight/60 hover:text-deep-orchid"
            }`}
          >
            {option.label}
          </Link>
        );
      })}
    </div>
  );
}

/**
 * Listing route: /products, optionally filtered with ?category=<slug> and
 * sorted with ?sort=newest|price_asc|price_desc, paginated with ?page=N.
 * Chose a flat /products route (over /[category]) so "all products" and
 * "shop by category" share one URL shape and the category filter degrades
 * to plain links, no client JS required.
 *
 * Categories and products are fetched in parallel (no waterfall): GET
 * /catalog/products filters by categoryId, but this page's URLs use the
 * friendlier category *slug* (from GET /catalog/categories). Resolving
 * slug -> id before fetching products would mean "fetch categories, then
 * fetch products" on every request — a real waterfall. R1's catalog is
 * small (six fixed categories, one early-stage brand), so instead this
 * fetches the full published listing (other filters/sort still passed
 * through to the API) and filters by category in-process below. Documented
 * first-pass simplification — worth revisiting if the catalog grows.
 */
export default async function ProductsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const categorySlug = firstValue(sp.category);
  const sortParam = firstValue(sp.sort);
  const sort = SORT_OPTIONS.some((o) => o.value === sortParam) ? (sortParam as SortValue) : undefined;
  const pageParam = Number(firstValue(sp.page));
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  let categories: readonly Category[] = [];
  let listings: readonly ProductListing[] = [];
  let loadError: string | null = null;

  try {
    [categories, listings] = await Promise.all([fetchCategories(), fetchProducts({ sort })]);
  } catch (error) {
    loadError = friendlyErrorMessage(error);
  }

  const activeCategory = categorySlug ? categories.find((c) => c.slug === categorySlug) : undefined;
  const filtered = activeCategory ? listings.filter((l) => l.product.categoryId === activeCategory.id) : listings;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // specs/seo.md #6: Home -> Shop -> {Category}, only when a category is resolved.
  const breadcrumbJsonLd = activeCategory
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "/" },
          { "@type": "ListItem", position: 2, name: "Shop", item: "/products" },
          {
            "@type": "ListItem",
            position: 3,
            name: activeCategory.nameEn,
            item: `/products?category=${activeCategory.slug}`,
          },
        ],
      }
    : null;

  return (
    <main>
      <Container className="py-8">
        {breadcrumbJsonLd ? (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
        ) : null}
        <h1 className="font-heading text-3xl text-midnight sm:text-4xl">{activeCategory ? activeCategory.nameEn : "Shop"}</h1>

        {loadError ? (
          <p
            role="alert"
            className="mt-6 rounded-md border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {loadError} Please refresh the page to try again.
          </p>
        ) : (
          <>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CategoryFilterNav categories={categories} activeSlug={activeCategory?.slug} />
              <SortLinks categorySlug={categorySlug} sort={sort} />
            </div>

            {pageItems.length === 0 ? (
              <p className="mt-16 text-center text-sm text-midnight/60">
                {activeCategory
                  ? `No products in ${activeCategory.nameEn} right now — check back soon.`
                  : "No products are available right now — check back soon."}
              </p>
            ) : (
              <>
                <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
                  {pageItems.map((listing, index) => (
                    <li key={listing.product.id}>
                      <ProductCard listing={listing} priority={index < 2} />
                    </li>
                  ))}
                </ul>
                <PaginationNav
                  page={safePage}
                  totalPages={totalPages}
                  basePath="/products"
                  searchParams={{ category: categorySlug, sort }}
                />
              </>
            )}
          </>
        )}
      </Container>
    </main>
  );
}
