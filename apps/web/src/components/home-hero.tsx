import Link from "next/link";
import { ProductImage } from "./product-image";
import { productTitle } from "@/lib/product-helpers";
import type { Banner } from "@/lib/content-api";
import type { ProductListing } from "@/lib/catalog-api";

/**
 * specs/merchandising.md #5: the "current drop" hero is the newest live
 * banner (admin-scheduled, specs/merchandising.md #6-#7) when one exists,
 * else a plain catalog-driven fallback built from the newest published
 * product — never a placeholder lifestyle image with invented copy.
 */
export function HomeHero({ banner, fallbackProduct }: { banner: Banner | null; fallbackProduct: ProductListing | null }) {
  if (banner) {
    return (
      <Link href={banner.linkTarget} className="group relative block aspect-[16/9] w-full overflow-hidden bg-midnight sm:aspect-[21/9]">
        <ProductImage url={banner.mediaUrl} alt={banner.altText ?? banner.headline} sizes="100vw" priority />
        <div className="absolute inset-0 flex items-end bg-gradient-to-t from-midnight/70 via-transparent to-transparent p-6">
          <h1 className="font-heading text-2xl text-white sm:text-3xl">{banner.headline}</h1>
        </div>
      </Link>
    );
  }

  if (fallbackProduct) {
    const cover = fallbackProduct.images[0];
    const title = productTitle(fallbackProduct.product);
    return (
      <Link
        href={`/products/${fallbackProduct.product.slug}`}
        className="group relative block aspect-[16/9] w-full overflow-hidden bg-midnight sm:aspect-[21/9]"
      >
        {cover ? (
          <ProductImage url={cover.url} alt={cover.altTextEn ?? cover.altTextBn ?? title} sizes="100vw" priority />
        ) : null}
        <div className="absolute inset-0 flex items-end bg-gradient-to-t from-midnight/70 via-transparent to-transparent p-6">
          <div>
            <p className="font-heading text-xs uppercase tracking-widest text-petal">New in</p>
            <h1 className="font-heading text-2xl text-white sm:text-3xl">{title}</h1>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 bg-midnight px-6 text-center sm:aspect-[21/9]">
      <h1 className="font-heading text-2xl text-white sm:text-3xl">Queen&apos;s Export</h1>
      <p className="max-w-md text-sm text-petal/80">Export-quality women&apos;s wear, QC-passed and cash on delivery.</p>
      <Link href="/products" className="mt-2 min-h-[44px] rounded-md bg-deep-orchid px-6 py-3 text-sm font-medium text-white">
        Shop now
      </Link>
    </div>
  );
}
