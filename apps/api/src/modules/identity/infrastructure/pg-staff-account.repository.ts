import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { StaffAccount, type StaffAccountProps } from "../domain/staff-account.entity";
import type { StaffRole } from "../domain/identity.types";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";

interface StaffAccountRow extends QueryResultRow {
  id: string;
  email: string | null;
  phone: string | null;
  password_hash: string;
  role: StaffRole;
  totp_secret_encrypted: string | null;
  totp_enabled: boolean;
  backup_code_hashes: string[];
  token_version: number;
  active: boolean;
  must_reenroll_totp: boolean;
}

@Injectable()
export class PgStaffAccountRepository implements StaffAccountRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findByIdentifier(identifier: string): Promise<StaffAccount | null> {
    const result = await this.pool.query<StaffAccountRow>(
      "SELECT * FROM staff_accounts WHERE email = $1 OR phone = $1 LIMIT 1",
      [identifier]
    );
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async findById(id: string): Promise<StaffAccount | null> {
    const result = await this.pool.query<StaffAccountRow>("SELECT * FROM staff_accounts WHERE id = $1", [id]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async save(account: StaffAccount): Promise<void> {
    const props = account.toProps();
    await this.pool.query(
      `UPDATE staff_accounts SET
         email = $2, phone = $3, password_hash = $4, role = $5,
         totp_secret_encrypted = $6, totp_enabled = $7, backup_code_hashes = $8,
         token_version = $9, active = $10, must_reenroll_totp = $11
       WHERE id = $1`,
      [
        props.id,
        props.email,
        props.phone,
        props.passwordHash,
        props.role,
        props.totpSecretEncrypted,
        props.totpEnabled,
        props.backupCodeHashes,
        props.tokenVersion,
        props.active,
        props.mustReenrollTotp,
      ]
    );
  }
}

function toEntity(row: StaffAccountRow): StaffAccount {
  const props: StaffAccountProps = {
    id: row.id,
    email: row.email,
    phone: row.phone,
    passwordHash: row.password_hash,
    role: row.role,
    totpSecretEncrypted: row.totp_secret_encrypted,
    totpEnabled: row.totp_enabled,
    backupCodeHashes: row.backup_code_hashes,
    tokenVersion: row.token_version,
    active: row.active,
    mustReenrollTotp: row.must_reenroll_totp,
  };
  return new StaffAccount(props);
}
