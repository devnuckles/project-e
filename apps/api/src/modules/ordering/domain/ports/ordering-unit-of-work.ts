import type { OrderRepository } from "./order.repository";
import type { OrderNumberSequenceRepository } from "./order-number-sequence.repository";

export interface OrderCreationTransaction {
  readonly orderNumbers: OrderNumberSequenceRepository;
  /** Only `insert`/`findByIdempotencyKey` are meaningful inside this transaction; the full `OrderRepository` shape is reused for convenience (same precedent as InventoryTransaction exposing full repository interfaces). */
  readonly orders: OrderRepository;
}

/**
 * Wraps the order-number reservation and the `orders`/`order_items` insert
 * in one database transaction — see place-order.ts's docblock for why this
 * transaction is deliberately separate from Inventory's own
 * `InventoryUnitOfWork.run` (used by `ReserveStock`, which commits
 * independently, earlier in the same request) rather than one shared
 * cross-context transaction. Same shape as `InventoryUnitOfWork`: commits
 * iff `work` resolves, rolls back (including the order-number reservation)
 * if it throws.
 */
export interface OrderingUnitOfWork {
  run<T>(work: (tx: OrderCreationTransaction) => Promise<T>): Promise<T>;
}
