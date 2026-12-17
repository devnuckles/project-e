import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { ConflictDomainError } from "../../shared/domain/domain-error";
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
  created_at: Date;
}

/** Postgres's unique_violation SQLSTATE code — see pg-stock-ledger.repository.ts's precedent. */
const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === UNIQUE_VIOLATION;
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

  async findAll(): Promise<StaffAccount[]> {
    const result = await this.pool.query<StaffAccountRow>("SELECT * FROM staff_accounts ORDER BY created_at DESC");
    return result.rows.map(toEntity);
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

  async insert(account: StaffAccount): Promise<void> {
    const props = account.toProps();
    try {
      await this.pool.query(
        `INSERT INTO staff_accounts
           (id, email, phone, password_hash, role, totp_secret_encrypted, totp_enabled,
            backup_code_hashes, token_version, active, must_reenroll_totp)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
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
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictDomainError("An account with this email or phone already exists.");
      }
      throw err;
    }
  }

  async changeRole(id: string, newRole: StaffRole): Promise<StaffAccount | null> {
    const result = await this.pool.query<StaffAccountRow>(
      `UPDATE staff_accounts SET role = $2, token_version = token_version + 1 WHERE id = $1 RETURNING *`,
      [id, newRole]
    );
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async setActive(id: string, active: boolean, bumpTokenVersion: boolean): Promise<StaffAccount | null> {
    const result = await this.pool.query<StaffAccountRow>(
      bumpTokenVersion
        ? `UPDATE staff_accounts SET active = $2, token_version = token_version + 1 WHERE id = $1 RETURNING *`
        : `UPDATE staff_accounts SET active = $2 WHERE id = $1 RETURNING *`,
      [id, active]
    );
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async resetTotp(id: string): Promise<StaffAccount | null> {
    const result = await this.pool.query<StaffAccountRow>(
      `UPDATE staff_accounts SET
         totp_secret_encrypted = NULL, totp_enabled = false, backup_code_hashes = '{}',
         must_reenroll_totp = false, token_version = token_version + 1
       WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0] ? toEntity(result.rows[0]) : null;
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
    createdAt: row.created_at,
  };
  return new StaffAccount(props);
}
