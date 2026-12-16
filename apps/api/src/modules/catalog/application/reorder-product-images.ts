import { Inject, Injectable } from "@nestjs/common";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { ProductImage } from "../domain/product-image.entity";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";

export interface ReorderProductImagesInput {
  readonly productId: string;
  /** Image ids in the desired display order (drag-and-drop result). */
  readonly orderedImageIds: readonly string[];
}

/** specs/catalog.md #6: drag-and-drop reordering. */
@Injectable()
export class ReorderProductImages {
  constructor(@Inject(CATALOG_TOKENS.ProductImageRepository) private readonly images: ProductImageRepository) {}

  async execute(input: ReorderProductImagesInput): Promise<void> {
    const existing = await this.images.listByProductId(input.productId);

    if (
      existing.length !== input.orderedImageIds.length ||
      !existing.every((image) => input.orderedImageIds.includes(image.id))
    ) {
      throw new ValidationDomainError("orderedImageIds must list exactly this product's current images.");
    }

    const byId = new Map(existing.map((image) => [image.id, image]));
    await Promise.all(
      input.orderedImageIds.map((id, position) => {
        const image = byId.get(id)!;
        return this.images.save(new ProductImage({ ...image.toProps(), position }));
      })
    );
  }
}
