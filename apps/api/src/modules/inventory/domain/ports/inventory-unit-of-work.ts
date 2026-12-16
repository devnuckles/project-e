import type { StockLedgerRepository } from "./stock-ledger.repository";
import type { VariantStockRepository } from "./variant-stock.repository";

export interface InventoryTransaction {
  readonly variantStock: VariantStockRepository;
  readonly stockLedger: StockLedgerRepository;
}

/**
 * Runs `work` inside one database transaction: commits iff `work`
 * resolves, rolls back everything it did (including earlier lines of the
 * same multi-line call) if it throws — spec #4's "the whole transaction
 * rolls back ... including any lines already reserved earlier in the same
 * transaction".
 *
 * This is the one port in Inventory that models a cross-table transaction.
 * Identity and Catalog never needed one: none of their writes span two
 * tables atomically. Every write this spec describes does (`variant_stock`
 * + `stock_ledger` together), so the hexagonal seam here is "the unit of
 * work", not "the table" — `ReserveStock`/`ReleaseStock`/`DeductStock`/
 * `AdjustStock` each call `uow.run()` exactly once and do all their reads
 * and writes through the `tx` it hands back.
 */
export interface InventoryUnitOfWork {
  run<T>(work: (tx: InventoryTransaction) => Promise<T>): Promise<T>;
}
