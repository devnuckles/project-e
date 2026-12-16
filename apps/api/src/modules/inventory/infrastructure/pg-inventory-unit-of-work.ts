import { Inject, Injectable } from "@nestjs/common";
import type { Pool } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { InventoryTransaction, InventoryUnitOfWork } from "../domain/ports/inventory-unit-of-work";
import { PgStockLedgerRepository } from "./pg-stock-ledger.repository";
import { PgVariantStockRepository } from "./pg-variant-stock.repository";

@Injectable()
export class PgInventoryUnitOfWork implements InventoryUnitOfWork {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async run<T>(work: (tx: InventoryTransaction) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const tx: InventoryTransaction = {
        variantStock: new PgVariantStockRepository(client),
        stockLedger: new PgStockLedgerRepository(client),
      };
      const result = await work(tx);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // The connection is already broken; swallow so the original error is what surfaces.
      }
      throw err;
    } finally {
      client.release();
    }
  }
}
