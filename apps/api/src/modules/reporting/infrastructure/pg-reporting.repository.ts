import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { OrderStatus } from "../../ordering/domain/ordering.types";
import type { ReportingRepository } from "../domain/ports/reporting.repository";
import type {
  CodDueFromCouriers,
  LowStockVariant,
  SalesReportFilter,
  SalesReportRow,
  TodayOrderStats,
} from "../domain/reporting.types";

/**
 * specs/dashboard-reports.md "Data and API". Every query here is a plain
 * read against Ordering's `orders`/`order_items`, Inventory's
 * `variant_stock`, Courier's `courier_bookings` and Catalog's
 * `product_variants`/`products`/`categories` — same cross-context direct
 * read precedent as Inventory's `PgVariantIdentityReader` (which reads
 * Catalog's `product_variants` without importing `CatalogModule`).
 */
@Injectable()
export class PgReportingRepository implements ReportingRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async countOrdersCreatedBetween(start: Date, end: Date): Promise<TodayOrderStats> {
    const result = await this.pool.query<{ order_count: string; revenue_poisha: string | null }>(
      `SELECT count(*)::text AS order_count, coalesce(sum(total_poisha), 0)::text AS revenue_poisha
       FROM orders
       WHERE created_at >= $1 AND created_at < $2`,
      [start, end]
    );
    const row = result.rows[0];
    return { orderCount: Number(row?.order_count ?? "0"), revenuePoisha: Number(row?.revenue_poisha ?? "0") };
  }

  async countOrdersByStatus(status: OrderStatus): Promise<number> {
    const result = await this.pool.query<{ count: string }>("SELECT count(*)::text AS count FROM orders WHERE status = $1", [
      status,
    ]);
    return Number(result.rows[0]?.count ?? "0");
  }

  async getCodDueFromCouriers(): Promise<CodDueFromCouriers> {
    const result = await this.pool.query<{ order_count: string; amount_poisha: string | null }>(
      `SELECT count(*)::text AS order_count, coalesce(sum(cb.cod_amount_poisha), 0)::text AS amount_poisha
       FROM courier_bookings cb
       JOIN orders o ON o.id = cb.order_id
       WHERE o.status = 'dispatched'`
    );
    const row = result.rows[0];
    return { orderCount: Number(row?.order_count ?? "0"), amountPoisha: Number(row?.amount_poisha ?? "0") };
  }

  async getLowStockVariants(threshold: number): Promise<readonly LowStockVariant[]> {
    const result = await this.pool.query<{
      variant_id: string;
      product_id: string;
      sku: string;
      size: string;
      colour: string;
      title_en: string | null;
      title_bn: string | null;
      available: number;
    }>(
      `SELECT vs.variant_id AS variant_id, p.id AS product_id, pv.sku AS sku, pv.size AS size, pv.colour AS colour,
              p.title_en AS title_en, p.title_bn AS title_bn, (vs.on_hand - vs.reserved) AS available
       FROM variant_stock vs
       JOIN product_variants pv ON pv.id = vs.variant_id
       JOIN products p ON p.id = pv.product_id
       WHERE (vs.on_hand - vs.reserved) < $1
       ORDER BY available ASC, pv.sku ASC`,
      [threshold]
    );
    return result.rows.map((row) => ({
      variantId: row.variant_id,
      productId: row.product_id,
      sku: row.sku,
      size: row.size,
      colour: row.colour,
      productTitleEn: row.title_en,
      productTitleBn: row.title_bn,
      available: row.available,
    }));
  }

  async getSalesReport(filter: SalesReportFilter): Promise<readonly SalesReportRow[]> {
    switch (filter.groupBy) {
      case "day":
        return this.salesByDay(filter);
      case "category":
        return this.salesByCategory(filter);
      case "product":
        return this.salesByProduct(filter);
      case "channel":
        return this.salesByChannel(filter);
    }
  }

  private async salesByDay(filter: SalesReportFilter): Promise<readonly SalesReportRow[]> {
    // Grouped on the Dhaka calendar date (AT TIME ZONE converts the
    // timestamptz to a Dhaka-local naive timestamp first) — consistent
    // with dhaka-time.ts's own fixed-offset definition of "day".
    const result = await this.query(
      filter,
      `SELECT to_char(o.created_at AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS key,
              count(DISTINCT o.id)::text AS order_count,
              coalesce(sum(oi.quantity), 0)::text AS items_sold,
              coalesce(sum(oi.line_total_poisha), 0)::text AS revenue_poisha
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.created_at >= $1 AND o.created_at < $2
       GROUP BY key
       ORDER BY key ASC`
    );
    return result.map((row) => toRow(row, row.key, row.key));
  }

  private async salesByChannel(filter: SalesReportFilter): Promise<readonly SalesReportRow[]> {
    const result = await this.query(
      filter,
      `SELECT o.source AS key,
              count(DISTINCT o.id)::text AS order_count,
              coalesce(sum(oi.quantity), 0)::text AS items_sold,
              coalesce(sum(oi.line_total_poisha), 0)::text AS revenue_poisha
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.created_at >= $1 AND o.created_at < $2
       GROUP BY o.source
       ORDER BY coalesce(sum(oi.line_total_poisha), 0) DESC`
    );
    return result.map((row) => toRow(row, row.key, row.key));
  }

  private async salesByCategory(filter: SalesReportFilter): Promise<readonly SalesReportRow[]> {
    const result = await this.query(
      filter,
      `SELECT c.id AS key, c.name_en AS label,
              count(DISTINCT o.id)::text AS order_count,
              coalesce(sum(oi.quantity), 0)::text AS items_sold,
              coalesce(sum(oi.line_total_poisha), 0)::text AS revenue_poisha
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN product_variants pv ON pv.id = oi.variant_id
       JOIN products p ON p.id = pv.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE o.created_at >= $1 AND o.created_at < $2
       GROUP BY c.id, c.name_en
       ORDER BY coalesce(sum(oi.line_total_poisha), 0) DESC`
    );
    return result.map((row) => toRow(row, row.key, row.label ?? row.key));
  }

  private async salesByProduct(filter: SalesReportFilter): Promise<readonly SalesReportRow[]> {
    const result = await this.query(
      filter,
      `SELECT p.id AS key, coalesce(p.title_en, p.title_bn, p.slug) AS label,
              count(DISTINCT o.id)::text AS order_count,
              coalesce(sum(oi.quantity), 0)::text AS items_sold,
              coalesce(sum(oi.line_total_poisha), 0)::text AS revenue_poisha
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN product_variants pv ON pv.id = oi.variant_id
       JOIN products p ON p.id = pv.product_id
       WHERE o.created_at >= $1 AND o.created_at < $2
       GROUP BY p.id, label
       ORDER BY coalesce(sum(oi.line_total_poisha), 0) DESC`
    );
    return result.map((row) => toRow(row, row.key, row.label ?? row.key));
  }

  private async query(filter: SalesReportFilter, sql: string): Promise<readonly SalesRow[]> {
    const result = await this.pool.query<SalesRow>(sql, [filter.from, filter.toExclusive]);
    return result.rows;
  }
}

interface SalesRow extends QueryResultRow {
  key: string;
  label?: string;
  order_count: string;
  items_sold: string;
  revenue_poisha: string;
}

function toRow(row: SalesRow, key: string, label: string): SalesReportRow {
  return {
    key,
    label,
    orderCount: Number(row.order_count),
    itemsSold: Number(row.items_sold),
    revenuePoisha: Number(row.revenue_poisha),
  };
}
