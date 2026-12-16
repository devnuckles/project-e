import { randomUUID } from "node:crypto";
import type { AuditLogEntry, AuditLogRepository } from "../../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../../shared/domain/domain-error";
import { StockBelowReservedError } from "../../domain/inventory.errors";
import type { NewStockLedgerEntry, Pagination } from "../../domain/inventory.types";
import type { InventoryTransaction, InventoryUnitOfWork } from "../../domain/ports/inventory-unit-of-work";
import type { LedgerPage, StockLedgerRepository } from "../../domain/ports/stock-ledger.repository";
import type { VariantIdentity, VariantIdentityReader } from "../../domain/ports/variant-identity-reader";
import type { VariantStockRepository } from "../../domain/ports/variant-stock.repository";
import { StockLedgerEntry } from "../../domain/stock-ledger-entry.entity";
import { VariantStock, type VariantStockProps } from "../../domain/variant-stock.entity";

/** In-memory fakes for every Inventory port — same pattern as Identity's/Catalog's. */

export class FakeVariantStockRepository implements VariantStockRepository {
  private readonly byId = new Map<string, VariantStockProps>();

  seed(stock: VariantStock): void {
    this.byId.set(stock.variantId, stock.toProps());
  }

  async findById(variantId: string): Promise<VariantStock | null> {
    const props = this.byId.get(variantId);
    return props ? new VariantStock(props) : null;
  }

  async findByIds(variantIds: readonly string[]): Promise<ReadonlyMap<string, VariantStock>> {
    const result = new Map<string, VariantStock>();
    for (const id of variantIds) {
      const props = this.byId.get(id);
      if (props) result.set(id, new VariantStock(props));
    }
    return result;
  }

  /**
   * Faithfully reproduces the real `UPDATE ... WHERE on_hand - reserved >=
   * qty`'s semantics: only mutates when the check passes, otherwise leaves
   * the row untouched and reports "0 rows affected" (returns false) —
   * exactly what the real statement would do under a Postgres row lock.
   * See reserve-stock.test.ts's top comment for why this is what makes a
   * *sequential* unit test of this method a valid proxy for the real
   * concurrent-transaction guarantee.
   */
  async tryReserve(variantId: string, qty: number): Promise<boolean> {
    const props = this.byId.get(variantId);
    if (!props) return false;
    if (props.onHand - props.reserved < qty) return false;
    this.byId.set(variantId, { ...props, reserved: props.reserved + qty, updatedAt: new Date() });
    return true;
  }

  async release(variantId: string, qty: number): Promise<void> {
    const props = this.byId.get(variantId);
    if (!props) return;
    this.byId.set(variantId, { ...props, reserved: props.reserved - qty, updatedAt: new Date() });
  }

  async deduct(variantId: string, qty: number): Promise<void> {
    const props = this.byId.get(variantId);
    if (!props) return;
    this.byId.set(variantId, {
      ...props,
      onHand: props.onHand - qty,
      reserved: props.reserved - qty,
      updatedAt: new Date(),
    });
  }

  async adjustOnHand(variantId: string, delta: number): Promise<VariantStock> {
    const props = this.byId.get(variantId);
    if (!props) {
      throw new NotFoundDomainError(`No stock row for variant ${variantId}.`);
    }
    const nextOnHand = props.onHand + delta;
    if (nextOnHand < props.reserved) {
      throw new StockBelowReservedError(props.reserved);
    }
    const updated = { ...props, onHand: nextOnHand, updatedAt: new Date() };
    this.byId.set(variantId, updated);
    return new VariantStock(updated);
  }

  /** Internal-only: lets FakeInventoryUnitOfWork simulate a transaction rollback. */
  snapshot(): Map<string, VariantStockProps> {
    return new Map([...this.byId].map(([id, props]) => [id, { ...props }]));
  }

  /** Internal-only: lets FakeInventoryUnitOfWork simulate a transaction rollback. */
  restore(snapshot: Map<string, VariantStockProps>): void {
    this.byId.clear();
    for (const [id, props] of snapshot) this.byId.set(id, props);
  }
}

interface LedgerSnapshot {
  readonly entries: readonly StockLedgerEntry[];
  readonly seenKeys: ReadonlySet<string>;
}

export class FakeStockLedgerRepository implements StockLedgerRepository {
  readonly entries: StockLedgerEntry[] = [];
  private readonly seenKeys = new Set<string>();

  async insertIfAbsent(entry: NewStockLedgerEntry): Promise<boolean> {
    const key = `${entry.referenceType}:${entry.referenceId}:${entry.movementType}`;
    if (this.seenKeys.has(key)) return false;
    this.seenKeys.add(key);
    this.entries.push(
      new StockLedgerEntry({
        id: randomUUID(),
        variantId: entry.variantId,
        movementType: entry.movementType,
        quantity: entry.quantity,
        referenceType: entry.referenceType,
        referenceId: entry.referenceId,
        note: entry.note ?? null,
        createdBy: entry.createdBy ?? null,
        createdAt: new Date(),
      })
    );
    return true;
  }

  async listByVariant(variantId: string, pagination: Pagination): Promise<LedgerPage> {
    const all = this.entries
      .filter((entry) => entry.variantId === variantId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (pagination.page - 1) * pagination.pageSize;
    return {
      entries: all.slice(start, start + pagination.pageSize),
      total: all.length,
      page: pagination.page,
      pageSize: pagination.pageSize,
    };
  }

  /** Internal-only: lets FakeInventoryUnitOfWork simulate a transaction rollback. */
  snapshot(): LedgerSnapshot {
    return { entries: [...this.entries], seenKeys: new Set(this.seenKeys) };
  }

  /** Internal-only: lets FakeInventoryUnitOfWork simulate a transaction rollback. */
  restore(snapshot: LedgerSnapshot): void {
    this.entries.length = 0;
    this.entries.push(...snapshot.entries);
    this.seenKeys.clear();
    for (const key of snapshot.seenKeys) this.seenKeys.add(key);
  }
}

/**
 * Reproduces real transaction semantics for the fakes: snapshots both
 * tables before `work` runs, and restores them if `work` throws. This is
 * what makes the multi-line-rollback test (spec #4, test case 5)
 * meaningful against in-memory fakes, instead of just hoping nothing
 * partially wrote.
 */
export class FakeInventoryUnitOfWork implements InventoryUnitOfWork {
  constructor(
    private readonly variantStock: FakeVariantStockRepository,
    private readonly stockLedger: FakeStockLedgerRepository
  ) {}

  async run<T>(work: (tx: InventoryTransaction) => Promise<T>): Promise<T> {
    const stockSnapshot = this.variantStock.snapshot();
    const ledgerSnapshot = this.stockLedger.snapshot();
    try {
      return await work({ variantStock: this.variantStock, stockLedger: this.stockLedger });
    } catch (err) {
      this.variantStock.restore(stockSnapshot);
      this.stockLedger.restore(ledgerSnapshot);
      throw err;
    }
  }
}

export class FakeVariantIdentityReader implements VariantIdentityReader {
  private readonly byId = new Map<string, VariantIdentity>();

  seed(variantId: string, identity: VariantIdentity): void {
    this.byId.set(variantId, identity);
  }

  async getIdentity(variantId: string): Promise<VariantIdentity | null> {
    return this.byId.get(variantId) ?? null;
  }
}

/** Same shape as Catalog's own FakeAuditLogRepository — each module keeps its own copy, per that module's precedent. */
export class FakeAuditLogRepository implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];

  async record(entry: AuditLogEntry): Promise<void> {
    this.entries.push(entry);
  }
}

export function buildVariantStock(overrides: Partial<VariantStockProps> & { variantId: string }): VariantStock {
  const defaults: VariantStockProps = {
    variantId: overrides.variantId,
    onHand: 10,
    reserved: 0,
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  };
  return new VariantStock({ ...defaults, ...overrides });
}
