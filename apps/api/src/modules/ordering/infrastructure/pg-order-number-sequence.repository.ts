import type { Pool, PoolClient, QueryResultRow } from "pg";
import type { OrderNumberSequenceRepository } from "../domain/ports/order-number-sequence.repository";

type Queryable = Pool | PoolClient;

interface CounterRow extends QueryResultRow {
  assigned_seq: number;
}

/**
 * Only ever called through the transaction-scoped instance (inside
 * OrderingUnitOfWork.run, bound to a PoolClient) — see the port's docblock.
 * One atomic `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` takes the
 * same row lock an `UPDATE` would (the "UPDATE ... RETURNING" pattern
 * Inventory's reservation mechanics use), so concurrent order creation in
 * the same year serializes on this row instead of racing a read-then-write.
 *
 * `next_seq` stored in the row is always "the next value to hand out";
 * `assigned_seq` (`next_seq - 1` after the increment) is what this order
 * actually gets. On the very first order of a year, the `INSERT` branch
 * fires with `next_seq = 2`, so `assigned_seq = 1`.
 */
export class PgOrderNumberSequenceRepository implements OrderNumberSequenceRepository {
  constructor(private readonly db: Queryable) {}

  async nextOrderNumber(year: number): Promise<string> {
    const result = await this.db.query<CounterRow>(
      `INSERT INTO order_number_counters (year, next_seq) VALUES ($1, 2)
       ON CONFLICT (year) DO UPDATE SET next_seq = order_number_counters.next_seq + 1
       RETURNING (next_seq - 1) AS assigned_seq`,
      [year]
    );
    const assigned = result.rows[0]?.assigned_seq;
    if (assigned === undefined) {
      throw new Error(`Failed to reserve an order number for year ${year}.`);
    }
    return `QE-${year}-${String(assigned).padStart(6, "0")}`;
  }
}
