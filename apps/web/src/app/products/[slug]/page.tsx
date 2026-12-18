import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api-client";
import { friendlyErrorMessage } from "@/lib/error-messages";
import { fetchProductBySlug, type ProductDetail } from "@/lib/catalog-api";
import { productTitle } from "@/lib/product-helpers";
import { ProductGallery } from "@/components/product-gallery";
import { VariantSelector } from "@/components/variant-selector";
import { SizeChartDetails } from "@/components/size-chart-details";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

interface LoadResult {
  detail: ProductDetail | null;
  error: string | null;
}

/**
 * specs/catalog.md #11 / GetProductForStorefront: a draft/scheduled
 * product's slug 404s exactly like a non-existent one (ApiError status 404,
 * code "NOT_FOUND") — routed to Next's notFound() so it renders
 * not-found.tsx. Any other failure (network unreachable, 5xx) is a real
 * fetch error, shown inline by the page body instead of a blank screen.
 */
async function loadProduct(slug: string): Promise<LoadResult> {
  try {
    return { detail: await fetchProductBySlug(slug), error: null };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    return { detail: null, error: friendlyErrorMessage(error) };
  }
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    // Next dedupes identical in-flight fetch()es during one render pass, so
    // this doesn't double the network call against the page body's own
    // fetchProductBySlug(slug) below.
    const detail = await fetchProductBySlug(slug);
    const title = detail.product.metaTitleEn ?? productTitle(detail.product);
    const description =
      detail.product.metaDescriptionEn ?? detail.product.descriptionEn ?? detail.product.descriptionBn ?? undefined;
    return { title, description };
  } catch {
    // Best-effort: the page body's own loading/error/not-found states cover
    // the user-visible failure; metadata just falls back to the root
    // layout's default title rather than throwing during metadata generation.
    return {};
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const { detail, error } = await loadProduct(slug);

  if (error) {
    return (
      <main className="mx-auto max-w-sm px-4 py-24 text-center">
        <p role="alert" className="text-sm text-midnight">
          {error}
        </p>
        <Link
          href="/products"
          className="mt-4 inline-block min-h-[44px] text-sm font-medium text-deep-orchid underline-offset-2 hover:underline"
        >
          Back to shop
        </Link>
      </main>
    );
  }

  if (!detail) {
    notFound();
  }

  const { product, variants, images, sizeChart } = detail;
  const title = productTitle(product);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: title,
    description: product.descriptionEn ?? product.descriptionBn ?? undefined,
    image: images.filter((i) => !i.isVideo).map((i) => i.url),
    offers: variants.map((v) => ({
      "@type": "Offer",
      sku: v.sku,
      price: (v.pricePoisha / 100).toFixed(2),
      priceCurrency: "BDT",
      availability: v.stockStatus === "sold_out" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
    })),
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="grid gap-8 md:grid-cols-2">
        <ProductGallery images={images} alt={title} />

        <div className="flex flex-col gap-4">
          <div>
            <h1 className="font-heading text-2xl text-midnight">{title}</h1>
            {product.titleBn ? <p className="font-bangla text-base text-midnight/70">{product.titleBn}</p> : null}
          </div>

          <VariantSelector
            variants={variants}
            productSlug={product.slug}
            productTitle={title}
            imageUrl={images.find((image) => !image.isVideo)?.url ?? ""}
          />

          {product.descriptionEn || product.descriptionBn ? (
            <div className="flex flex-col gap-2 border-t border-midnight/10 pt-4 text-sm text-midnight/80">
              {product.descriptionEn ? <p>{product.descriptionEn}</p> : null}
              {product.descriptionBn ? <p className="font-bangla leading-relaxed">{product.descriptionBn}</p> : null}
            </div>
          ) : null}

          {product.fit || product.fabricComposition ? (
            <dl className="grid grid-cols-2 gap-2 border-t border-midnight/10 pt-4 text-sm">
              {product.fit ? (
                <div>
                  <dt className="text-midnight/50">Fit</dt>
                  <dd className="text-midnight">{product.fit}</dd>
                </div>
              ) : null}
              {product.fabricComposition ? (
                <div>
                  <dt className="text-midnight/50">Fabric</dt>
                  <dd className="text-midnight">{product.fabricComposition}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          {sizeChart ? <SizeChartDetails sizeChart={sizeChart} /> : null}
        </div>
      </div>
    </main>
  );
}
