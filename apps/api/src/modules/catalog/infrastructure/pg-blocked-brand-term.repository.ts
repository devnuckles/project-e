import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { BlockedBrandTerm, type BlockedBrandTermProps } from "../domain/blocked-brand-term.entity";
import type { BlockedBrandTermRepository } from "../domain/ports/blocked-brand-term.repository";

interface BlockedBrandTermRow extends QueryResultRow {
  id: string;
  term: string;
  added_by: string;
  created_at: Date;
}

@Injectable()
export class PgBlockedBrandTermRepository implements BlockedBrandTermRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findAll(): Promise<readonly BlockedBrandTerm[]> {
    const result = await this.pool.query<BlockedBrandTermRow>("SELECT * FROM blocked_brand_terms ORDER BY created_at");
    return result.rows.map(toEntity);
  }

  async create(term: BlockedBrandTerm): Promise<void> {
    const props = term.toProps();
    await this.pool.query(
      `INSERT INTO blocked_brand_terms (id, term, added_by, created_at) VALUES ($1, $2, $3, $4)`,
      [props.id, props.term, props.addedBy, props.createdAt]
    );
  }

  async delete(id: string): Promise<void> {
    await this.pool.query("DELETE FROM blocked_brand_terms WHERE id = $1", [id]);
  }
}

function toEntity(row: BlockedBrandTermRow): BlockedBrandTerm {
  const props: BlockedBrandTermProps = {
    id: row.id,
    term: row.term,
    addedBy: row.added_by,
    createdAt: row.created_at,
  };
  return new BlockedBrandTerm(props);
}
