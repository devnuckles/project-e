import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { SkuAlreadyExistsError } from "../domain/catalog.errors";
import { ProductVariant } from "../domain/product-variant.entity";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";

export interface UpdateVariantInput {
  readonly variantId: string;
  readonly sku?: string;
  readonly size?: string;
  readonly colour?: string;
  readonly pricePoisha?: number;
  readonly compareAtPricePoisha?: number | null;
}

@Injectable()
export class UpdateVariant {
  constructor(@Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository) {}

  async execute(input: UpdateVariantInput): Promise<void> {
    const variant = await this.variants.findById(input.variantId);
    if (!variant) {
      throw new NotFoundDomainError("Variant not found.");
    }

    const props = variant.toProps();

    if (input.sku !== undefined && input.sku !== props.sku) {
      const existing = await this.variants.findBySku(input.sku);
      if (existing && existing.id !== variant.id) {
        throw new SkuAlreadyExistsError(input.sku);
      }
    }

    await this.variants.save(
      new ProductVariant({
        ...props,
        sku: input.sku ?? props.sku,
        size: input.size ?? props.size,
        colour: input.colour ?? props.colour,
        pricePoisha: input.pricePoisha ?? props.pricePoisha,
        compareAtPricePoisha: input.compareAtPricePoisha === undefined ? props.compareAtPricePoisha : input.compareAtPricePoisha,
      })
    );
  }
}
