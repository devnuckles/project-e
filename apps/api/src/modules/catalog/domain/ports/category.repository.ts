import type { Category } from "../catalog.types";

/** specs/catalog.md #8: the six R1 categories are seeded by migration, read-only here. */
export interface CategoryRepository {
  findAll(): Promise<readonly Category[]>;
  findById(id: string): Promise<Category | null>;
}
