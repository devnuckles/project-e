import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductProps } from "../domain/product.entity";

export interface ListProductsForAdminInput {
  readonly status?: "draft" | "published" | "scheduled";
  readonly categoryId?: string;
}

/** Admin read: any status, no stock/variant join (specs/catalog.md "Admin API"). */
@Injectable()
export class ListProductsForAdmin {
  constructor(@Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository) {}

  async execute(input: ListProductsForAdminInput): Promise<readonly ProductProps[]> {
    const products = await this.products.list({ status: input.status, categoryId: input.categoryId });
    return products.map((p) => p.toProps());
  }
}
