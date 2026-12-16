import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { toStockStatus } from "./catalog-read-models";
import type { ProductWithVariantsAndImages } from "./catalog-read-models";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";
import type { SizeChartRepository } from "../domain/ports/size-chart.repository";
import type { VariantStockReader } from "../domain/ports/variant-stock-reader";
import type { SizeChartProps } from "../domain/size-chart.entity";

export interface ProductForStorefront extends ProductWithVariantsAndImages {
  readonly sizeChart: SizeChartProps | null;
}

/**
 * specs/catalog.md #11, test case 5: a draft/scheduled product's slug 404s
 * here exactly like a non-existent one — never leaks via a direct lookup.
 */
@Injectable()
export class GetProductForStorefront {
  constructor(
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository,
    @Inject(CATALOG_TOKENS.ProductImageRepository) private readonly images: ProductImageRepository,
    @Inject(CATALOG_TOKENS.SizeChartRepository) private readonly sizeCharts: SizeChartRepository,
    @Inject(CATALOG_TOKENS.VariantStockReader) private readonly stockReader: VariantStockReader
  ) {}

  async execute(slug: string): Promise<ProductForStorefront> {
    const product = await this.products.findBySlug(slug);
    if (!product || !product.isPublished()) {
      throw new NotFoundDomainError("Product not found.");
    }

    const [variants, images] = await Promise.all([
      this.variants.listByProductId(product.id),
      this.images.listByProductId(product.id),
    ]);

    const stock = await this.stockReader.getAvailableBulk(variants.map((v) => v.id));
    const sizeChartId = product.sizeChartId;
    const sizeChart = sizeChartId ? await this.sizeCharts.findById(sizeChartId) : null;

    return {
      product: product.toProps(),
      variants: variants.map((v) => ({ ...v.toProps(), stockStatus: toStockStatus(stock.get(v.id) ?? null) })),
      images: images.map((i) => i.toProps()),
      sizeChart: sizeChart ? sizeChart.toProps() : null,
    };
  }
}
