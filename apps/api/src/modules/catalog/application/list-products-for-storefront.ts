import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { toStockStatus } from "./catalog-read-models";
import type { ProductWithVariantsAndImages } from "./catalog-read-models";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";
import type { VariantStockReader } from "../domain/ports/variant-stock-reader";

export interface ListProductsForStorefrontInput {
  readonly categoryId?: string;
  readonly fit?: string;
  readonly colour?: string;
  readonly fabricComposition?: string;
  readonly minPricePoisha?: number;
  readonly maxPricePoisha?: number;
  /** specs/merchandising.md #1: the "Best sellers" home rail. */
  readonly featured?: boolean;
  readonly sort?: "newest" | "price_asc" | "price_desc";
  readonly size?: string;
  readonly inStockOnly?: boolean;
}

/**
 * specs/catalog.md #10: size-in-stock is computed by joining live Inventory
 * data, never cached on the product. `size`/`inStockOnly` filter after that
 * join, since the repository's own filter (category/fit/colour/fabric/price)
 * has no visibility into stock.
 */
@Injectable()
export class ListProductsForStorefront {
  constructor(
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository,
    @Inject(CATALOG_TOKENS.ProductImageRepository) private readonly images: ProductImageRepository,
    @Inject(CATALOG_TOKENS.VariantStockReader) private readonly stockReader: VariantStockReader
  ) {}

  async execute(input: ListProductsForStorefrontInput): Promise<readonly ProductWithVariantsAndImages[]> {
    const products = await this.products.list({
      categoryId: input.categoryId,
      fit: input.fit,
      colour: input.colour,
      fabricComposition: input.fabricComposition,
      minPricePoisha: input.minPricePoisha,
      maxPricePoisha: input.maxPricePoisha,
      featured: input.featured,
      sort: input.sort,
      status: "published",
    });

    const results = await Promise.all(
      products.map(async (product) => {
        const [variants, images] = await Promise.all([
          this.variants.listByProductId(product.id),
          this.images.listByProductId(product.id),
        ]);
        const stock = await this.stockReader.getAvailableBulk(variants.map((v) => v.id));

        let withStock = variants.map((v) => ({ ...v.toProps(), stockStatus: toStockStatus(stock.get(v.id) ?? null) }));
        if (input.size) {
          withStock = withStock.filter((v) => v.size === input.size);
        }
        if (input.inStockOnly) {
          withStock = withStock.filter((v) => v.stockStatus !== "sold_out");
        }

        return { product: product.toProps(), variants: withStock, images: images.map((i) => i.toProps()) };
      })
    );

    return results.filter((r) => r.variants.length > 0);
  }
}
