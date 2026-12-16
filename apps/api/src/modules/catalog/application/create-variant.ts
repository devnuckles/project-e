import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { SkuAlreadyExistsError } from "../domain/catalog.errors";
import { ProductVariant } from "../domain/product-variant.entity";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";

export interface CreateVariantInput {
  readonly productId: string;
  readonly sku: string;
  readonly size: string;
  readonly colour: string;
  readonly pricePoisha: number;
  readonly compareAtPricePoisha?: number | null;
}

/** specs/catalog.md #2. SKU is unique across every product, not just within one (Edge cases). */
@Injectable()
export class CreateVariant {
  constructor(
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository
  ) {}

  async execute(input: CreateVariantInput): Promise<ProductVariant> {
    const product = await this.products.findById(input.productId);
    if (!product) {
      throw new NotFoundDomainError("Product not found.");
    }

    if (await this.variants.findBySku(input.sku)) {
      throw new SkuAlreadyExistsError(input.sku);
    }

    const variant = new ProductVariant({
      id: randomUUID(),
      productId: input.productId,
      sku: input.sku,
      size: input.size,
      colour: input.colour,
      pricePoisha: input.pricePoisha,
      compareAtPricePoisha: input.compareAtPricePoisha ?? null,
      active: true,
    });

    await this.variants.create(variant);
    return variant;
  }
}
