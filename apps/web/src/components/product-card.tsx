import Link from "next/link";
import { ProductImage } from "./product-image";
import { ProductBadges } from "./product-badges";
import { productTitle, priceRangeLabel, computeProductBadges } from "@/lib/product-helpers";
import type { ProductListing } from "@/lib/catalog-api";

/** One tile in the 2-column (mobile) / 4-column (desktop) shop grid. */
export function ProductCard({ listing, priority }: { listing: ProductListing; priority?: boolean }) {
  const { product, variants, images } = listing;
  const cover = images[0];
  const allSoldOut = variants.length > 0 && variants.every((v) => v.stockStatus === "sold_out");
  const badges = computeProductBadges(product, variants);

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col gap-2 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-md bg-petal">
        <ProductBadges badges={badges} />
        {cover ? (
          <ProductImage
            url={cover.url}
            alt={cover.altTextEn ?? cover.altTextBn ?? productTitle(product)}
            sizes="(min-width: 768px) 25vw, 50vw"
            priority={priority}
            className="transition duration-200 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-midnight/40">Photo coming soon</div>
        )}
        {allSoldOut ? (
          <span className="absolute right-2 top-2 z-10 rounded bg-midnight/80 px-2 py-1 text-xs font-medium text-white">
            Sold out
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-0.5 px-0.5">
        <h3 className="font-heading text-sm text-midnight group-hover:text-deep-orchid">{productTitle(product)}</h3>
        <p className="text-sm font-medium text-midnight/80">{priceRangeLabel(variants)}</p>
      </div>
    </Link>
  );
}
