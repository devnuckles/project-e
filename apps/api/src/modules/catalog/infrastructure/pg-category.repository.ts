import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { Category } from "../domain/catalog.types";
import type { CategoryRepository } from "../domain/ports/category.repository";

interface CategoryRow extends QueryResultRow {
  id: string;
  slug: string;
  name_bn: string;
  name_en: string;
}

@Injectable()
export class PgCategoryRepository implements CategoryRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findAll(): Promise<readonly Category[]> {
    const result = await this.pool.query<CategoryRow>("SELECT * FROM categories ORDER BY name_en");
    return result.rows.map(toCategory);
  }

  async findById(id: string): Promise<Category | null> {
    const result = await this.pool.query<CategoryRow>("SELECT * FROM categories WHERE id = $1", [id]);
    return result.rows[0] ? toCategory(result.rows[0]) : null;
  }
}

function toCategory(row: CategoryRow): Category {
  return { id: row.id, slug: row.slug, nameBn: row.name_bn, nameEn: row.name_en };
}
