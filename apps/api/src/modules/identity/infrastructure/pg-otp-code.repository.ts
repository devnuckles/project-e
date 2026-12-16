import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { CustomerOtpCode } from "../domain/customer-otp-code.entity";
import type { OtpCodeRepository } from "../domain/ports/otp-code.repository";

interface OtpCodeRow extends QueryResultRow {
  id: string;
  phone: string;
  code_hash: string;
  expires_at: Date;
  consumed_at: Date | null;
  requested_ip: string | null;
}

@Injectable()
export class PgOtpCodeRepository implements OtpCodeRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async create(code: CustomerOtpCode): Promise<void> {
    const props = code.toProps();
    await this.pool.query(
      `INSERT INTO customer_otp_codes (id, phone, code_hash, expires_at, consumed_at, requested_ip)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [props.id, props.phone, props.codeHash, props.expiresAt, null, props.requestedIp]
    );
  }

  async findActiveByPhone(phone: string): Promise<CustomerOtpCode | null> {
    const result = await this.pool.query<OtpCodeRow>(
      `SELECT * FROM customer_otp_codes
       WHERE phone = $1 AND consumed_at IS NULL AND expires_at > now()
       ORDER BY expires_at DESC LIMIT 1`,
      [phone]
    );
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async markConsumed(id: string, now: Date): Promise<void> {
    await this.pool.query("UPDATE customer_otp_codes SET consumed_at = $2 WHERE id = $1", [id, now]);
  }

  async invalidateActiveForPhone(phone: string, now: Date): Promise<void> {
    await this.pool.query(
      "UPDATE customer_otp_codes SET consumed_at = $2 WHERE phone = $1 AND consumed_at IS NULL",
      [phone, now]
    );
  }
}

function toEntity(row: OtpCodeRow): CustomerOtpCode {
  return new CustomerOtpCode({
    id: row.id,
    phone: row.phone,
    codeHash: row.code_hash,
    expiresAt: row.expires_at,
    consumedAt: row.consumed_at,
    requestedIp: row.requested_ip,
  });
}
