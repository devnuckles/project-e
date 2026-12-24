import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api-client";
import { friendlyErrorMessage } from "@/lib/error-messages";
import { fetchProductBySlug, type ProductDetail } from "@/lib/catalog-api";
import { computeProductBadges, isRealPhotoUrl, productTitle } from "@/lib/product-helpers";
import { fetchPublicStoreSettings } from "@/lib/store-settings-api";
import { ProductGallery } from "@/components/product-gallery";
import { ProductBadges } from "@/components/product-badges";
import { VariantSelector } from "@/components/variant-selector";
import { SizeChartDetails } from "@/components/size-chart-details";
import { Container } from "@/components/ui/container";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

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

/**
 * specs/seo.md #1, #3, #4: meta title/description already exist end-to-end
 * in Catalog (specs/catalog.md) — this adds the canonical tag and Open
 * Graph/Twitter Card so a shared product link shows a real preview card on
 * Facebook/Messenger/WhatsApp, this market's core channels.
 */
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
    const canonicalPath = `/products/${slug}`;
    const realPhoto = detail.images.find((i) => !i.isVideo && isRealPhotoUrl(i.url));

    return {
      title,
      description,
      alternates: { canonical: canonicalPath },
      openGraph: {
        type: "website",
        title,
        description,
        url: canonicalPath,
        images: realPhoto ? [{ url: realPhoto.url, alt: realPhoto.altTextEn ?? realPhoto.altTextBn ?? title }] : undefined,
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: realPhoto ? [realPhoto.url] : undefined,
      },
    };
  } catch {
    // Best-effort: the page body's own loading/error/not-found states cover
    // the user-visible failure; metadata just falls back to the root
    // layout's default title rather than throwing during metadata generation.
    return {};
  }
}

/**
 * Best-effort: the WhatsApp/Messenger order buttons are a nice-to-have on
 * top of "Add to cart", never worth failing the whole product page over —
 * same reasoning as NotifyOrderEvent's best-effort sends.
 */
async function loadSocialSettings(): Promise<{ whatsappNumber: string | null; facebookPageUsername: string | null }> {
  try {
    const settings = await fetchPublicStoreSettings();
    return { whatsappNumber: settings.whatsappNumber, facebookPageUsername: settings.facebookPageUsername };
  } catch {
    return { whatsappNumber: null, facebookPageUsername: null };
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [{ detail, error }, socialSettings] = await Promise.all([loadProduct(slug), loadSocialSettings()]);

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
  const badges = computeProductBadges(product, variants);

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
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <Container className="py-8">
        <div className="grid gap-8 md:grid-cols-2 md:gap-12">
          <div className="relative">
            <ProductBadges badges={badges} />
            <ProductGallery images={images} alt={title} />
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <h1 className="font-heading text-3xl text-midnight sm:text-4xl">{title}</h1>
              {product.titleBn ? <p className="font-bangla text-base text-midnight/70">{product.titleBn}</p> : null}
            </div>

            <VariantSelector
              variants={variants}
              productSlug={product.slug}
              productTitle={title}
              imageUrl={images.find((image) => !image.isVideo)?.url ?? ""}
              productUrl={`${SITE_URL}/products/${product.slug}`}
              whatsappNumber={socialSettings.whatsappNumber}
              facebookPageUsername={socialSettings.facebookPageUsername}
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
      </Container>
    </main>
  );
}
