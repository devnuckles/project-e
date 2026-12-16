import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { RefreshToken } from "../domain/refresh-token.entity";
import type { SubjectType } from "../domain/identity.types";
import type { RefreshTokenRepository } from "../domain/ports/refresh-token.repository";

interface RefreshTokenRow extends QueryResultRow {
  id: string;
  subject_type: SubjectType;
  subject_id: string;
  token_hash: string;
  family_id: string;
  issued_at: Date;
  expires_at: Date;
  revoked_at: Date | null;
  replaced_by: string | null;
  user_agent: string | null;
  ip: string | null;
}

@Injectable()
export class PgRefreshTokenRepository implements RefreshTokenRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async create(token: RefreshToken): Promise<void> {
    const props = token.toProps();
    await this.pool.query(
      `INSERT INTO refresh_tokens
         (id, subject_type, subject_id, token_hash, family_id, issued_at, expires_at, revoked_at, replaced_by, user_agent, ip)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        props.id,
        props.subjectType,
        props.subjectId,
        props.tokenHash,
        props.familyId,
        props.issuedAt,
        props.expiresAt,
        props.revokedAt,
        props.replacedBy,
        props.userAgent,
        props.ip,
      ]
    );
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    const result = await this.pool.query<RefreshTokenRow>("SELECT * FROM refresh_tokens WHERE token_hash = $1", [
      tokenHash,
    ]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async markRotated(tokenId: string, replacementId: string, now: Date): Promise<void> {
    await this.pool.query("UPDATE refresh_tokens SET replaced_by = $2, revoked_at = $3 WHERE id = $1", [
      tokenId,
      replacementId,
      now,
    ]);
  }

  async markRevoked(tokenId: string, now: Date): Promise<void> {
    await this.pool.query("UPDATE refresh_tokens SET revoked_at = $2 WHERE id = $1", [tokenId, now]);
  }

  async revokeFamily(familyId: string, now: Date): Promise<void> {
    await this.pool.query("UPDATE refresh_tokens SET revoked_at = $2 WHERE family_id = $1 AND revoked_at IS NULL", [
      familyId,
      now,
    ]);
  }

  async revokeAllForSubject(subjectType: string, subjectId: string, now: Date): Promise<void> {
    await this.pool.query(
      "UPDATE refresh_tokens SET revoked_at = $3 WHERE subject_type = $1 AND subject_id = $2 AND revoked_at IS NULL",
      [subjectType, subjectId, now]
    );
  }
}

function toEntity(row: RefreshTokenRow): RefreshToken {
  return new RefreshToken({
    id: row.id,
    subjectType: row.subject_type,
    subjectId: row.subject_id,
    tokenHash: row.token_hash,
    familyId: row.family_id,
    issuedAt: row.issued_at,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    replacedBy: row.replaced_by,
    userAgent: row.user_agent,
    ip: row.ip,
  });
}
