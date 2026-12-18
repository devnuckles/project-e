import type { MetadataRoute } from "next";
import { fetchCategories, fetchProducts } from "@/lib/catalog-api";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * specs/seo.md #7. Static entries (home, the plain shop listing) are always
 * present; per-category and per-product entries are added best-effort — if
 * the catalog API is unreachable, this degrades to the static entries
 * instead of failing the whole route (specs/seo.md Edge cases).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/products`, changeFrequency: "daily", priority: 0.9 },
  ];

  try {
    const categories = await fetchCategories();
    for (const category of categories) {
      entries.push({
        url: `${SITE_URL}/products?category=${category.slug}`,
        changeFrequency: "daily",
        priority: 0.7,
      });
    }
  } catch {
    // Catalog API unreachable — keep the static entries above, omit categories.
  }

  try {
    // GET /catalog/products already guarantees published-only
    // (specs/catalog.md #10) — never leaks a draft/scheduled product here.
    const listings = await fetchProducts({});
    for (const { product } of listings) {
      entries.push({
        url: `${SITE_URL}/products/${product.slug}`,
        lastModified: product.updatedAt,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
  } catch {
    // Catalog API unreachable — keep the static/category entries above.
  }

  return entries;
}
