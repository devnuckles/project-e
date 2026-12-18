import type { Pool } from "pg";
import { CredentialOverride } from "../domain/credential.entity";
import type { CredentialRepository } from "../domain/ports/credential.repository";

interface CredentialRow {
  key: string;
  value_encrypted: string;
  updated_at: Date;
  updated_by: string | null;
}

export class PgCredentialRepository implements CredentialRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<readonly CredentialOverride[]> {
    const result = await this.pool.query<CredentialRow>("SELECT * FROM payment_credentials");
    return result.rows.map(toEntity);
  }

  async findByKey(key: string): Promise<CredentialOverride | null> {
    const result = await this.pool.query<CredentialRow>("SELECT * FROM payment_credentials WHERE key = $1", [key]);
    const row = result.rows[0];
    return row ? toEntity(row) : null;
  }

  async upsert(key: string, valueEncrypted: string, updatedBy: string | null): Promise<CredentialOverride> {
    const result = await this.pool.query<CredentialRow>(
      `INSERT INTO payment_credentials (key, value_encrypted, updated_at, updated_by)
       VALUES ($1, $2, now(), $3)
       ON CONFLICT (key) DO UPDATE SET value_encrypted = $2, updated_at = now(), updated_by = $3
       RETURNING *`,
      [key, valueEncrypted, updatedBy]
    );
    // INSERT ... ON CONFLICT ... RETURNING always returns exactly one row.
    return toEntity(result.rows[0]!);
  }

  async clear(key: string): Promise<void> {
    await this.pool.query("DELETE FROM payment_credentials WHERE key = $1", [key]);
  }
}

function toEntity(row: CredentialRow): CredentialOverride {
  return new CredentialOverride({
    key: row.key,
    valueEncrypted: row.value_encrypted,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  });
}
