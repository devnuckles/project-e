import type { Product } from "./product.entity";
import type { ProductVariant } from "./product-variant.entity";
import type { ProductImage } from "./product-image.entity";

/**
 * specs/catalog.md #3: publish is rejected with the specific reasons it
 * failed, not a generic error. Pure function, no I/O — the brand-name check
 * (#5) is a separate, async port call the PublishProduct use case runs
 * alongside this.
 */
export function evaluatePublishReadiness(
  product: Product,
  variants: readonly ProductVariant[],
  images: readonly ProductImage[]
): readonly string[] {
  const reasons: string[] = [];

  if (variants.length === 0) {
    reasons.push("at least one variant is required");
  }
  if (images.length === 0) {
    reasons.push("at least one image is required");
  }
  if (!product.hasBilingualTitleAndDescription()) {
    reasons.push("title and description are required in both Bangla and English");
  }

  return reasons;
}
