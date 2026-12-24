import { Inject, Injectable } from "@nestjs/common";
import type { Pool } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { HomeLayoutProps, HomeLayoutSection } from "../domain/home-layout.entity";
import type { HomeLayoutRepository } from "../domain/ports/home-layout.repository";

interface HomeLayoutRow {
  sections: HomeLayoutSection[];
  updated_at: Date | null;
  updated_by: string | null;
}

@Injectable()
export class PgHomeLayoutRepository implements HomeLayoutRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async get(): Promise<HomeLayoutProps | null> {
    const result = await this.pool.query<HomeLayoutRow>(
      "SELECT * FROM home_layout_settings WHERE singleton = true"
    );
    const row = result.rows[0];
    return row ? toProps(row) : null;
  }

  async replace(sections: readonly HomeLayoutSection[], updatedBy: string | null): Promise<HomeLayoutProps> {
    const result = await this.pool.query<HomeLayoutRow>(
      `INSERT INTO home_layout_settings (singleton, sections, updated_at, updated_by)
       VALUES (true, $1, now(), $2)
       ON CONFLICT (singleton) DO UPDATE SET
         sections = $1, updated_at = now(), updated_by = $2
       RETURNING *`,
      [JSON.stringify(sections), updatedBy]
    );
    // INSERT ... ON CONFLICT ... RETURNING always returns exactly one row.
    return toProps(result.rows[0]!);
  }
}

function toProps(row: HomeLayoutRow): HomeLayoutProps {
  return {
    sections: row.sections,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}
