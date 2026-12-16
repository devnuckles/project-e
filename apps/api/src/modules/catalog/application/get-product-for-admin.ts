import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";
import type { ProductProps } from "../domain/product.entity";
import type { ProductVariantProps } from "../domain/product-variant.entity";
import type { ProductImageProps } from "../domain/product-image.entity";

export interface ProductForAdmin {
  readonly product: ProductProps;
  readonly variants: readonly ProductVariantProps[];
  readonly images: readonly ProductImageProps[];
}

/** Admin read: any status, raw data — no storefront stock join (specs/catalog.md #10/#11 is customer-facing only). */
@Injectable()
export class GetProductForAdmin {
  constructor(
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository,
    @Inject(CATALOG_TOKENS.ProductImageRepository) private readonly images: ProductImageRepository
  ) {}

  async execute(productId: string): Promise<ProductForAdmin> {
    const product = await this.products.findById(productId);
    if (!product) {
      throw new NotFoundDomainError("Product not found.");
    }

    const [variants, images] = await Promise.all([
      this.variants.listByProductId(productId),
      this.images.listByProductId(productId),
    ]);

    return {
      product: product.toProps(),
      variants: variants.map((v) => v.toProps()),
      images: images.map((i) => i.toProps()),
    };
  }
}
