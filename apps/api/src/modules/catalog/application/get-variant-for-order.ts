import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";
import type { ProductStatus } from "../domain/catalog.types";

export interface VariantForOrder {
  readonly variantId: string;
  readonly productId: string;
  readonly categoryId: string;
  readonly sku: string;
  readonly size: string;
  readonly pricePoisha: number;
  readonly variantActive: boolean;
  readonly productStatus: ProductStatus;
  /** specs/checkout.md #5a: per-item shippable weight; null falls back to the configured default item weight (see ordering/application/calculate-delivery-charge.ts). */
  readonly shippingWeightGrams: number | null;
}

/**
 * Judgment call (per this task's instructions — the same "add one
 * low-risk export" pattern already used twice in this codebase, for
 * RunScheduledPublishJob and for InventoryBackedVariantStockReader's
 * VariantStockReader port): Ordering needs to recompute price/identity at
 * order-submit time and never trust a client-sent price (checkout.md's
 * Edge cases), so it needs read access into Catalog. Rather than giving
 * Ordering a repository-level port into Catalog's tables (which would leak
 * Catalog's schema across the bounded-context boundary), Catalog exposes
 * this one read-only application use case and Ordering calls it in-process
 * exactly like it calls Inventory's ReserveStock/ReleaseStock. No other
 * Catalog file's behaviour is touched.
 *
 * Shape mirrors what Ordering actually needs to re-validate a line, no
 * more: whether the variant exists, its current price, and whether it's
 * still purchasable (variant active AND parent product published) — a
 * draft/unpublished product's variant must not be orderable even if the
 * variant row itself is still `active`. `categoryId` and
 * `shippingWeightGrams` were added for specs/checkout.md #5a/#18: Ordering's
 * dynamic per-kg delivery charge needs each line's shippable weight, and
 * coupon scope matching (specs/coupons.md #3) needs each line's category.
 */
@Injectable()
export class GetVariantForOrder {
  constructor(
    @Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository,
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository
  ) {}

  async execute(variantId: string): Promise<VariantForOrder | null> {
    const variant = await this.variants.findById(variantId);
    if (!variant) return null;
    const product = await this.products.findById(variant.productId);
    if (!product) return null;

    return {
      variantId: variant.id,
      productId: variant.productId,
      categoryId: product.categoryId,
      sku: variant.sku,
      size: variant.toProps().size,
      pricePoisha: variant.price.toPoisha(),
      variantActive: variant.active,
      productStatus: product.status,
      shippingWeightGrams: product.shippingWeightGrams,
    };
  }

  async executeBulk(variantIds: readonly string[]): Promise<ReadonlyMap<string, VariantForOrder>> {
    const uniqueIds = [...new Set(variantIds)];
    const entries = await Promise.all(
      uniqueIds.map(async (id): Promise<readonly [string, VariantForOrder] | null> => {
        const found = await this.execute(id);
        return found ? ([id, found] as const) : null;
      })
    );
    return new Map(entries.filter((e): e is readonly [string, VariantForOrder] => e !== null));
  }
}
