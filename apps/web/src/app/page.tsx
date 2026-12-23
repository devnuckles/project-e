import type { Metadata } from "next";
import { fetchCategories, fetchProducts, type Category, type ProductListing } from "@/lib/catalog-api";
import { fetchActiveBanners, type Banner } from "@/lib/content-api";
import { isWithinNewArrivalWindow } from "@/lib/product-helpers";
import { HomeHero } from "@/components/home-hero";
import { TrustStrip } from "@/components/trust-strip";
import { CategoryGrid } from "@/components/category-grid";
import { ProductRail } from "@/components/product-rail";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const RAIL_SIZE = 12;

// No dynamic API is used on this page (no cookies/headers/searchParams), so
// Next prerenders it once at build time and serves that same static HTML
// forever — new arrivals and best sellers would never change without a
// redeploy. Revalidate in the background at most once a minute instead.
export const revalidate = 60;

/**
 * specs/merchandising.md #5: current drop/hero, six categories, trust strip,
 * new arrivals and best sellers — every Server Component, no client-side
 * carousel/slider library (PRD performance budget: initial JS on home kept
 * under ~200KB). Each independent fetch fails open (catch -> empty array)
 * so one slow/down dependency never blanks the whole page.
 */
export default async function HomePage() {
  const [categories, banners, listings] = await Promise.all([
    fetchCategories().catch((): readonly Category[] => []),
    fetchActiveBanners().catch((): readonly Banner[] => []),
    fetchProducts({ sort: "newest" }).catch((): readonly ProductListing[] => []),
  ]);

  const newArrivals = listings.filter((l) => isWithinNewArrivalWindow(l.product.publishedAt)).slice(0, RAIL_SIZE);
  const bestSellers = listings.filter((l) => l.product.featured).slice(0, RAIL_SIZE);

  return (
    <main>
      <HomeHero banner={banners[0] ?? null} fallbackProduct={listings[0] ?? null} />
      <TrustStrip />
      <CategoryGrid categories={categories} />
      <ProductRail title="New arrivals" listings={newArrivals} />
      <ProductRail title="Best sellers" listings={bestSellers} />
    </main>
  );
}
