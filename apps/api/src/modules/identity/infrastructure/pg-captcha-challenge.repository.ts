import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { CaptchaChallenge } from "../domain/captcha-challenge.entity";
import type { CaptchaChallengeRepository } from "../domain/ports/captcha-challenge.repository";

interface CaptchaChallengeRow extends QueryResultRow {
  id: string;
  code_hash: string;
  expires_at: Date;
  consumed_at: Date | null;
}

@Injectable()
export class PgCaptchaChallengeRepository implements CaptchaChallengeRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async create(challenge: CaptchaChallenge): Promise<void> {
    const props = challenge.toProps();
    await this.pool.query(
      `INSERT INTO captcha_challenges (id, code_hash, expires_at, consumed_at)
       VALUES ($1, $2, $3, $4)`,
      [props.id, props.codeHash, props.expiresAt, null]
    );
  }

  async findById(id: string): Promise<CaptchaChallenge | null> {
    const result = await this.pool.query<CaptchaChallengeRow>("SELECT * FROM captcha_challenges WHERE id = $1", [id]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async markConsumed(id: string, now: Date): Promise<void> {
    await this.pool.query("UPDATE captcha_challenges SET consumed_at = $2 WHERE id = $1", [id, now]);
  }
}

function toEntity(row: CaptchaChallengeRow): CaptchaChallenge {
  return new CaptchaChallenge({
    id: row.id,
    codeHash: row.code_hash,
    expiresAt: row.expires_at,
    consumedAt: row.consumed_at,
  });
}
