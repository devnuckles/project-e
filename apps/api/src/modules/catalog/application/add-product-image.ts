import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { validateImageUpload } from "../../shared/domain/media-validation";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { ProductImage } from "../domain/product-image.entity";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";
import type { MediaStorage, UploadedMedia } from "../domain/ports/media-storage";

export interface AddProductImageInput {
  readonly productId: string;
  readonly media: UploadedMedia;
  readonly altTextBn?: string | null;
  readonly altTextEn?: string | null;
  readonly isVideo?: boolean;
}

/** specs/catalog.md #6. Appends to the end of the current ordering. */
@Injectable()
export class AddProductImage {
  constructor(
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(CATALOG_TOKENS.ProductImageRepository) private readonly images: ProductImageRepository,
    @Inject(CATALOG_TOKENS.MediaStorage) private readonly mediaStorage: MediaStorage
  ) {}

  async execute(input: AddProductImageInput): Promise<ProductImage> {
    const product = await this.products.findById(input.productId);
    if (!product) {
      throw new NotFoundDomainError("Product not found.");
    }

    // isVideo has no admin UI yet (nothing sends it true today); until a video upload path
    // exists, every upload here — image or not — is validated as a still image.
    validateImageUpload(input.media);

    const existing = await this.images.listByProductId(input.productId);
    const stored = await this.mediaStorage.upload(input.media);

    const image = new ProductImage({
      id: randomUUID(),
      productId: input.productId,
      url: stored.url,
      altTextBn: input.altTextBn ?? null,
      altTextEn: input.altTextEn ?? null,
      position: existing.length,
      isVideo: input.isVideo ?? false,
    });

    await this.images.create(image);
    return image;
  }
}
