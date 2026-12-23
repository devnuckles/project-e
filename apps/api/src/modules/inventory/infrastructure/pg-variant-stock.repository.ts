import type { Pool, PoolClient, QueryResultRow } from "pg";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { StockBelowReservedError } from "../domain/inventory.errors";
import type { VariantStockRepository } from "../domain/ports/variant-stock.repository";
import { VariantStock, type VariantStockProps } from "../domain/variant-stock.entity";

type Queryable = Pool | PoolClient;

interface VariantStockRow extends QueryResultRow {
  variant_id: string;
  on_hand: number;
  reserved: number;
  updated_at: Date;
}

/**
 * Bound either to the pool (standalone reads — see inventory.module.ts,
 * injected for GetVariantStock) or to a transaction's PoolClient (inside
 * PgInventoryUnitOfWork.run, as tx.variantStock). Both `Pool` and
 * `PoolClient` share the same `.query()` signature, so this class doesn't
 * need to know or care which one it has — that's why it's constructed
 * with plain `new`, not Nest DI, when used transactionally.
 */
export class PgVariantStockRepository implements VariantStockRepository {
  constructor(private readonly db: Queryable) {}

  async findById(variantId: string): Promise<VariantStock | null> {
    const result = await this.db.query<VariantStockRow>("SELECT * FROM variant_stock WHERE variant_id = $1", [
      variantId,
    ]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async findByIds(variantIds: readonly string[]): Promise<ReadonlyMap<string, VariantStock>> {
    if (variantIds.length === 0) return new Map();
    const result = await this.db.query<VariantStockRow>("SELECT * FROM variant_stock WHERE variant_id = ANY($1)", [
      variantIds,
    ]);
    return new Map(result.rows.map((row) => [row.variant_id, toEntity(row)]));
  }

  async tryReserve(variantId: string, qty: number): Promise<boolean> {
    const result = await this.db.query(
      `UPDATE variant_stock SET reserved = reserved + $2, updated_at = now()
       WHERE variant_id = $1 AND on_hand - reserved >= $2`,
      [variantId, qty]
    );
    return (result.rowCount ?? 0) === 1;
  }

  async release(variantId: string, qty: number): Promise<void> {
    await this.db.query(`UPDATE variant_stock SET reserved = reserved - $2, updated_at = now() WHERE variant_id = $1`, [
      variantId,
      qty,
    ]);
  }

  async deduct(variantId: string, qty: number): Promise<void> {
    await this.db.query(
      `UPDATE variant_stock SET on_hand = on_hand - $2, reserved = reserved - $2, updated_at = now() WHERE variant_id = $1`,
      [variantId, qty]
    );
  }

  /**
   * Pre-checks under a row lock (`SELECT ... FOR UPDATE`) rather than
   * letting the `CHECK (on_hand - reserved >= 0)` constraint fire and
   * catching the violation: Postgres aborts the *entire* transaction on
   * any statement error, including a check violation, until a ROLLBACK —
   * catching it here would also poison the ledger insert AdjustStock does
   * in the same transaction (the "SAVEPOINT" trick PgStockLedgerRepository
   * uses for duplicate-insert detection would work here too, but the
   * pre-check is simpler and avoids a redundant round trip). The CHECK
   * constraint in the migration stays as pure defense in depth per spec
   * #9 — this path is not expected to ever trigger it.
   */
  async adjustOnHand(variantId: string, delta: number): Promise<VariantStock> {
    // Catalog's CreateVariant never creates a matching variant_stock row —
    // Inventory doesn't get told when a variant is created, by design (see
    // inventory.module.ts: these are separate bounded contexts). Without
    // this, the very first adjustment on a brand-new variant always failed
    // with NotFoundDomainError. ON CONFLICT DO NOTHING makes this call
    // self-initializing instead, while leaving the row's current value
    // alone if it already exists.
    await this.db.query("INSERT INTO variant_stock (variant_id) VALUES ($1) ON CONFLICT (variant_id) DO NOTHING", [
      variantId,
    ]);

    const current = await this.db.query<VariantStockRow>("SELECT * FROM variant_stock WHERE variant_id = $1 FOR UPDATE", [
      variantId,
    ]);
    const row = current.rows[0];
    if (!row) {
      throw new NotFoundDomainError(`No stock row for variant ${variantId}.`);
    }

    const nextOnHand = row.on_hand + delta;
    if (nextOnHand < row.reserved) {
      throw new StockBelowReservedError(row.reserved);
    }

    const updated = await this.db.query<VariantStockRow>(
      `UPDATE variant_stock SET on_hand = on_hand + $2, updated_at = now() WHERE variant_id = $1 RETURNING *`,
      [variantId, delta]
    );
    const updatedRow = updated.rows[0];
    if (!updatedRow) {
      throw new NotFoundDomainError(`No stock row for variant ${variantId}.`);
    }
    return toEntity(updatedRow);
  }
}

function toEntity(row: VariantStockRow): VariantStock {
  const props: VariantStockProps = {
    variantId: row.variant_id,
    onHand: row.on_hand,
    reserved: row.reserved,
    updatedAt: row.updated_at,
  };
  return new VariantStock(props);
}
