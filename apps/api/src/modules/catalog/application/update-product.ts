import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { SlugAlreadyExistsError, SlugImmutableError } from "../domain/catalog.errors";
import type { ProductProps } from "../domain/product.entity";
import type { ProductRepository } from "../domain/ports/product.repository";

/** specs/merchandising.md #3: `publishedAt` is system-managed (set by PublishProduct), never admin-editable directly. */
export type UpdateProductInput = Partial<
  Omit<ProductProps, "id" | "createdAt" | "updatedAt" | "status" | "scheduledPublishAt" | "publishedAt">
> & {
  readonly productId: string;
};

/** specs/catalog.md #9: slug is immutable once published. */
@Injectable()
export class UpdateProduct {
  constructor(@Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository) {}

  async execute(input: UpdateProductInput): Promise<void> {
    const product = await this.products.findById(input.productId);
    if (!product) {
      throw new NotFoundDomainError("Product not found.");
    }

    const { productId, slug, ...rest } = input;
    void productId;

    if (slug !== undefined && slug !== product.slug) {
      if (product.isPublished()) {
        throw new SlugImmutableError();
      }
      if (await this.products.existsWithSlug(slug, product.id)) {
        throw new SlugAlreadyExistsError(slug);
      }
    }

    await this.products.save(product.withUpdated({ ...rest, ...(slug !== undefined ? { slug } : {}) }));
  }
}
