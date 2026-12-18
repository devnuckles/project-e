import type { Pool } from "pg";
import { FeatureFlagOverride } from "../domain/feature-flag.entity";
import type { FeatureFlagRepository } from "../domain/ports/feature-flag.repository";

interface FeatureFlagRow {
  key: string;
  enabled: boolean;
  updated_at: Date;
  updated_by: string | null;
}

export class PgFeatureFlagRepository implements FeatureFlagRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<readonly FeatureFlagOverride[]> {
    const result = await this.pool.query<FeatureFlagRow>("SELECT * FROM feature_flags");
    return result.rows.map(toEntity);
  }

  async findByKey(key: string): Promise<FeatureFlagOverride | null> {
    const result = await this.pool.query<FeatureFlagRow>("SELECT * FROM feature_flags WHERE key = $1", [key]);
    const row = result.rows[0];
    return row ? toEntity(row) : null;
  }

  async upsert(key: string, enabled: boolean, updatedBy: string | null): Promise<FeatureFlagOverride> {
    const result = await this.pool.query<FeatureFlagRow>(
      `INSERT INTO feature_flags (key, enabled, updated_at, updated_by)
       VALUES ($1, $2, now(), $3)
       ON CONFLICT (key) DO UPDATE SET enabled = $2, updated_at = now(), updated_by = $3
       RETURNING *`,
      [key, enabled, updatedBy]
    );
    // INSERT ... ON CONFLICT ... RETURNING always returns exactly one row.
    return toEntity(result.rows[0]!);
  }
}

function toEntity(row: FeatureFlagRow): FeatureFlagOverride {
  return new FeatureFlagOverride({
    key: row.key,
    enabled: row.enabled,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  });
}
