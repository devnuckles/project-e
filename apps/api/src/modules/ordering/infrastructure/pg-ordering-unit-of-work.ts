import { Inject, Injectable } from "@nestjs/common";
import type { Pool } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { OrderCreationTransaction, OrderingUnitOfWork } from "../domain/ports/ordering-unit-of-work";
import { PgOrderNumberSequenceRepository } from "./pg-order-number-sequence.repository";
import { PgOrderRepository } from "./pg-order.repository";

/** Same shape as Inventory's PgInventoryUnitOfWork — see place-order.ts's docblock for why this is a separate transaction from Inventory's own. */
@Injectable()
export class PgOrderingUnitOfWork implements OrderingUnitOfWork {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async run<T>(work: (tx: OrderCreationTransaction) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const tx: OrderCreationTransaction = {
        orderNumbers: new PgOrderNumberSequenceRepository(client),
        orders: new PgOrderRepository(client),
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
