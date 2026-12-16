import type { StockLedgerEntry } from "../stock-ledger-entry.entity";
import type { NewStockLedgerEntry, Pagination } from "../inventory.types";

export interface LedgerPage {
  readonly entries: readonly StockLedgerEntry[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

/**
 * `stock_ledger` port (specs/stock-reservation.md #36). Insert-only: there
 * is deliberately no update/delete method, matching the migration's
 * `REVOKE UPDATE, DELETE` at the grant level — this interface can't even
 * express a mutation of an existing row.
 */
export interface StockLedgerRepository {
  /**
   * Inserts one row; returns `false` instead of throwing when
   * `(reference_type, reference_id, movement_type)` already exists. This
   * is the idempotency mechanism for a retried release/deduct call (spec
   * #36, test case 8) — see `PgStockLedgerRepository.insertIfAbsent` for
   * why it's a boolean return rather than a caught exception. Only call
   * this through the transaction-scoped instance handed to an
   * `InventoryUnitOfWork` callback (`tx.stockLedger`); the standalone
   * pool-bound instance injected for reads only ever calls `listByVariant`.
   */
  insertIfAbsent(entry: NewStockLedgerEntry): Promise<boolean>;

  /** Read-only, paginated, newest first. Never mutates (spec #10 / acceptance criterion 8). */
  listByVariant(variantId: string, pagination: Pagination): Promise<LedgerPage>;
}
