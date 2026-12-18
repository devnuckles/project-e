import type { Pool, PoolClient, QueryResultRow } from "pg";
import { Coupon, type CouponProps } from "../domain/coupon.types";
import type { CouponRepository } from "../domain/ports/coupon.repository";

type Queryable = Pool | PoolClient;

interface CouponRow extends QueryResultRow {
  id: string;
  code: string;
  type: CouponProps["type"];
  value_poisha_or_percent: number;
  min_order_poisha: number | null;
  max_uses_total: number | null;
  uses_total: number;
  max_uses_per_customer: number | null;
  valid_from: Date | null;
  valid_until: Date | null;
  scope: CouponProps["scope"];
  scope_ids: string[];
  active: boolean;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
}

/**
 * See `CouponRepository`'s own docblock for the `Queryable` dual-binding
 * rationale, and `CouponRedemptionPort`'s docblock (ordering/domain/ports/
 * ordering-unit-of-work.ts) for why Ordering constructs this class directly
 * (bound to its own transaction's client) instead of going through Nest DI.
 */
export class PgCouponRepository implements CouponRepository {
  constructor(private readonly db: Queryable) {}

  async findByCode(code: string): Promise<Coupon | null> {
    const result = await this.db.query<CouponRow>("SELECT * FROM coupons WHERE code = $1", [code]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async findById(id: string): Promise<Coupon | null> {
    const result = await this.db.query<CouponRow>("SELECT * FROM coupons WHERE id = $1", [id]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async list(): Promise<readonly Coupon[]> {
    const result = await this.db.query<CouponRow>("SELECT * FROM coupons ORDER BY created_at DESC");
    return result.rows.map(toEntity);
  }

  async existsByCode(code: string, excludingId?: string): Promise<boolean> {
    const result = await this.db.query<{ exists: boolean }>(
      excludingId
        ? "SELECT EXISTS(SELECT 1 FROM coupons WHERE code = $1 AND id <> $2)"
        : "SELECT EXISTS(SELECT 1 FROM coupons WHERE code = $1)",
      excludingId ? [code, excludingId] : [code]
    );
    return result.rows[0]?.exists ?? false;
  }

  async create(coupon: Coupon): Promise<void> {
    const props = coupon.toProps();
    await this.db.query(
      `INSERT INTO coupons (
         id, code, type, value_poisha_or_percent, min_order_poisha, max_uses_total, uses_total,
         max_uses_per_customer, valid_from, valid_until, scope, scope_ids, active, created_by,
         created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        props.id,
        props.code,
        props.type,
        props.value,
        props.minOrderPoisha,
        props.maxUsesTotal,
        props.usesTotal,
        props.maxUsesPerCustomer,
        props.validFrom,
        props.validUntil,
        props.scope,
        props.scopeIds,
        props.active,
        props.createdBy,
        props.createdAt,
        props.updatedAt,
      ]
    );
  }

  async update(coupon: Coupon): Promise<void> {
    const props = coupon.toProps();
    await this.db.query(
      `UPDATE coupons SET
         code = $2, type = $3, value_poisha_or_percent = $4, min_order_poisha = $5, max_uses_total = $6,
         max_uses_per_customer = $7, valid_from = $8, valid_until = $9, scope = $10, scope_ids = $11,
         active = $12, updated_at = $13
       WHERE id = $1`,
      [
        props.id,
        props.code,
        props.type,
        props.value,
        props.minOrderPoisha,
        props.maxUsesTotal,
        props.maxUsesPerCustomer,
        props.validFrom,
        props.validUntil,
        props.scope,
        props.scopeIds,
        props.active,
        props.updatedAt,
      ]
    );
  }

  async countRedemptionsForCustomer(couponId: string, customerPhone: string): Promise<number> {
    const result = await this.db.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM coupon_redemptions WHERE coupon_id = $1 AND customer_phone = $2",
      [couponId, customerPhone]
    );
    return Number(result.rows[0]?.count ?? "0");
  }

  async tryRedeem(input: {
    readonly couponId: string;
    readonly customerPhone: string;
    readonly orderId: string;
    readonly now: Date;
  }): Promise<boolean> {
    const result = await this.db.query(
      `UPDATE coupons
       SET uses_total = uses_total + 1, updated_at = $4
       WHERE id = $1
         AND active = true
         AND (valid_from IS NULL OR valid_from <= $4)
         AND (valid_until IS NULL OR valid_until >= $4)
         AND (max_uses_total IS NULL OR uses_total < max_uses_total)
         AND (
           max_uses_per_customer IS NULL
           OR (SELECT count(*) FROM coupon_redemptions WHERE coupon_id = $1 AND customer_phone = $2) < max_uses_per_customer
         )
       RETURNING id`,
      [input.couponId, input.customerPhone, input.orderId, input.now]
    );
    if ((result.rowCount ?? 0) === 0) return false;

    await this.db.query(
      `INSERT INTO coupon_redemptions (id, coupon_id, customer_phone, order_id, redeemed_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4)`,
      [input.couponId, input.customerPhone, input.orderId, input.now]
    );
    return true;
  }
}

function toEntity(row: CouponRow): Coupon {
  return new Coupon({
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value_poisha_or_percent,
    minOrderPoisha: row.min_order_poisha,
    maxUsesTotal: row.max_uses_total,
    usesTotal: row.uses_total,
    maxUsesPerCustomer: row.max_uses_per_customer,
    validFrom: row.valid_from,
    validUntil: row.valid_until,
    scope: row.scope,
    scopeIds: row.scope_ids ?? [],
    active: row.active,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}
