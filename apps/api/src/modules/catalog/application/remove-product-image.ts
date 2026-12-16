import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";

export interface RemoveProductImageInput {
  readonly imageId: string;
  readonly productId: string;
}

@Injectable()
export class RemoveProductImage {
  constructor(@Inject(CATALOG_TOKENS.ProductImageRepository) private readonly images: ProductImageRepository) {}

  async execute(input: RemoveProductImageInput): Promise<void> {
    const existing = await this.images.listByProductId(input.productId);
    const image = existing.find((candidate) => candidate.id === input.imageId);
    if (!image) {
      throw new NotFoundDomainError("Image not found.");
    }

    await this.images.delete(input.imageId);
  }
}
