import type { Pool, PoolClient, QueryResultRow } from "pg";
import type { NewStockLedgerEntry, Pagination } from "../domain/inventory.types";
import type { LedgerPage, StockLedgerRepository } from "../domain/ports/stock-ledger.repository";
import { StockLedgerEntry, type StockLedgerEntryProps } from "../domain/stock-ledger-entry.entity";

type Queryable = Pool | PoolClient;

interface StockLedgerRow extends QueryResultRow {
  id: string;
  variant_id: string;
  movement_type: StockLedgerEntryProps["movementType"];
  quantity: number;
  reference_type: StockLedgerEntryProps["referenceType"];
  reference_id: string;
  note: string | null;
  created_by: string | null;
  created_at: Date;
}

/** Postgres's unique_violation SQLSTATE code. */
const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === UNIQUE_VIOLATION;
}

/**
 * Bound either to the pool (standalone, read-only usage — see
 * inventory.module.ts, injected for GetVariantLedger) or to a
 * transaction's PoolClient (inside PgInventoryUnitOfWork.run, as
 * tx.stockLedger). `insertIfAbsent` must only be called on the
 * transaction-scoped instance — see below.
 */
export class PgStockLedgerRepository implements StockLedgerRepository {
  constructor(private readonly db: Queryable) {}

  /**
   * Wraps the INSERT in a SAVEPOINT rather than a bare try/catch: Postgres
   * aborts the *entire* enclosing transaction on any statement error,
   * including a unique violation, until a ROLLBACK or ROLLBACK TO
   * SAVEPOINT runs. Without the savepoint, a duplicate line in a
   * multi-line release/deduct retry would not just fail its own insert —
   * it would silently discard every sibling line's already-applied
   * mutation too, because the transaction can never reach COMMIT once
   * aborted (Postgres treats a COMMIT on an aborted transaction as a
   * ROLLBACK). This is the idempotency mechanism itself (spec #36, test
   * case 8), not a caught "already processed" application check.
   *
   * Only call this through a transaction-scoped instance: a bare
   * SAVEPOINT issued outside a transaction block errors.
   */
  async insertIfAbsent(entry: NewStockLedgerEntry): Promise<boolean> {
    await this.db.query("SAVEPOINT stock_ledger_insert");
    try {
      await this.db.query(
        `INSERT INTO stock_ledger (variant_id, movement_type, quantity, reference_type, reference_id, note, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          entry.variantId,
          entry.movementType,
          entry.quantity,
          entry.referenceType,
          entry.referenceId,
          entry.note ?? null,
          entry.createdBy ?? null,
        ]
      );
      await this.db.query("RELEASE SAVEPOINT stock_ledger_insert");
      return true;
    } catch (err) {
      if (isUniqueViolation(err)) {
        await this.db.query("ROLLBACK TO SAVEPOINT stock_ledger_insert");
        return false;
      }
      throw err;
    }
  }

  async listByVariant(variantId: string, pagination: Pagination): Promise<LedgerPage> {
    const offset = (pagination.page - 1) * pagination.pageSize;
    const [rows, count] = await Promise.all([
      this.db.query<StockLedgerRow>(
        `SELECT * FROM stock_ledger WHERE variant_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
        [variantId, pagination.pageSize, offset]
      ),
      this.db.query<{ count: string }>("SELECT count(*)::text AS count FROM stock_ledger WHERE variant_id = $1", [
        variantId,
      ]),
    ]);

    return {
      entries: rows.rows.map(toEntity),
      total: Number(count.rows[0]?.count ?? "0"),
      page: pagination.page,
      pageSize: pagination.pageSize,
    };
  }
}

function toEntity(row: StockLedgerRow): StockLedgerEntry {
  const props: StockLedgerEntryProps = {
    id: row.id,
    variantId: row.variant_id,
    movementType: row.movement_type,
    quantity: row.quantity,
    referenceType: row.reference_type,
    referenceId: row.reference_id,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
  return new StockLedgerEntry(props);
}
