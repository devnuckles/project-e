import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type {
  AddBlocklistedPhoneInput,
  BlocklistedPhoneRepository,
} from "../domain/ports/blocklisted-phone.repository";
import type { BlocklistedPhone } from "../domain/customers.types";

interface BlocklistedPhoneRow extends QueryResultRow {
  id: string;
  phone: string;
  reason: string;
  created_by: string;
  created_at: Date;
}

const COLUMNS = `id, phone, reason, created_by, created_at`;

@Injectable()
export class PgBlocklistedPhoneRepository implements BlocklistedPhoneRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async isBlocked(phone: string): Promise<boolean> {
    const result = await this.pool.query("SELECT 1 FROM blocklisted_phones WHERE phone = $1", [phone]);
    return result.rowCount !== null && result.rowCount > 0;
  }

  async findByPhone(phone: string): Promise<BlocklistedPhone | null> {
    const result = await this.pool.query<BlocklistedPhoneRow>(
      `SELECT ${COLUMNS} FROM blocklisted_phones WHERE phone = $1`,
      [phone]
    );
    const row = result.rows[0];
    return row ? toBlocklistedPhone(row) : null;
  }

  async list(): Promise<readonly BlocklistedPhone[]> {
    const result = await this.pool.query<BlocklistedPhoneRow>(
      `SELECT ${COLUMNS} FROM blocklisted_phones ORDER BY created_at DESC`
    );
    return result.rows.map(toBlocklistedPhone);
  }

  async add(input: AddBlocklistedPhoneInput): Promise<BlocklistedPhone> {
    const result = await this.pool.query<BlocklistedPhoneRow>(
      `INSERT INTO blocklisted_phones (id, phone, reason, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING ${COLUMNS}`,
      [randomUUID(), input.phone, input.reason, input.createdBy]
    );
    return toBlocklistedPhone(result.rows[0]!);
  }

  async remove(phone: string): Promise<boolean> {
    const result = await this.pool.query("DELETE FROM blocklisted_phones WHERE phone = $1", [phone]);
    return result.rowCount !== null && result.rowCount > 0;
  }
}

function toBlocklistedPhone(row: BlocklistedPhoneRow): BlocklistedPhone {
  return {
    id: row.id,
    phone: row.phone,
    reason: row.reason,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at),
  };
}
