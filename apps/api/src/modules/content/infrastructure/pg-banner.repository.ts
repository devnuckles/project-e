import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { Banner, type BannerProps } from "../domain/banner.entity";
import type { BannerRepository } from "../domain/ports/banner.repository";

interface BannerRow extends QueryResultRow {
  id: string;
  media_url: string;
  alt_text: string | null;
  headline: string;
  link_target: string;
  starts_at: Date | null;
  ends_at: Date | null;
  active: boolean;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

@Injectable()
export class PgBannerRepository implements BannerRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findById(id: string): Promise<Banner | null> {
    const result = await this.pool.query<BannerRow>("SELECT * FROM banners WHERE id = $1", [id]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async listAll(): Promise<readonly Banner[]> {
    const result = await this.pool.query<BannerRow>("SELECT * FROM banners ORDER BY sort_order ASC, created_at ASC");
    return result.rows.map(toEntity);
  }

  /** specs/merchandising.md #7: active = true AND now within [starts_at, ends_at] (open ends when null). */
  async listActive(now: Date): Promise<readonly Banner[]> {
    const result = await this.pool.query<BannerRow>(
      `SELECT * FROM banners
       WHERE active = true
         AND (starts_at IS NULL OR starts_at <= $1)
         AND (ends_at IS NULL OR ends_at >= $1)
       ORDER BY sort_order ASC, created_at ASC`,
      [now]
    );
    return result.rows.map(toEntity);
  }

  async create(banner: Banner): Promise<void> {
    const props = banner.toProps();
    await this.pool.query(
      `INSERT INTO banners (id, media_url, alt_text, headline, link_target, starts_at, ends_at, active, sort_order, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        props.id,
        props.mediaUrl,
        props.altText,
        props.headline,
        props.linkTarget,
        props.startsAt,
        props.endsAt,
        props.active,
        props.sortOrder,
        props.createdAt,
        props.updatedAt,
      ]
    );
  }

  async save(banner: Banner): Promise<void> {
    const props = banner.toProps();
    await this.pool.query(
      `UPDATE banners SET
         media_url = $2, alt_text = $3, headline = $4, link_target = $5,
         starts_at = $6, ends_at = $7, active = $8, sort_order = $9, updated_at = $10
       WHERE id = $1`,
      [
        props.id,
        props.mediaUrl,
        props.altText,
        props.headline,
        props.linkTarget,
        props.startsAt,
        props.endsAt,
        props.active,
        props.sortOrder,
        props.updatedAt,
      ]
    );
  }

  async delete(id: string): Promise<void> {
    await this.pool.query("DELETE FROM banners WHERE id = $1", [id]);
  }

  /** specs/merchandising.md #9, Edge cases: a non-existent id in the list is a harmless no-op UPDATE (0 rows affected). */
  async reorder(orderedBannerIds: readonly string[]): Promise<void> {
    await Promise.all(
      orderedBannerIds.map((id, index) =>
        this.pool.query("UPDATE banners SET sort_order = $2, updated_at = now() WHERE id = $1", [id, index])
      )
    );
  }
}

function toEntity(row: BannerRow): Banner {
  const props: BannerProps = {
    id: row.id,
    mediaUrl: row.media_url,
    altText: row.alt_text,
    headline: row.headline,
    linkTarget: row.link_target,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    active: row.active,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  return new Banner(props);
}
