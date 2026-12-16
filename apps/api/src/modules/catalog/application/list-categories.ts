import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { Category } from "../domain/catalog.types";
import type { CategoryRepository } from "../domain/ports/category.repository";

/** specs/catalog.md #8: the fixed six R1 categories. */
@Injectable()
export class ListCategories {
  constructor(@Inject(CATALOG_TOKENS.CategoryRepository) private readonly categories: CategoryRepository) {}

  async execute(): Promise<readonly Category[]> {
    return this.categories.findAll();
  }
}
