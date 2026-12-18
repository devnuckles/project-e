import type { Order } from "../order.entity";
import type { OrderItem } from "../order-item.entity";
import type { OrderLineRequest, OrderSource, OrderStatus, PaymentStatus } from "../ordering.types";

export interface OrderWithItems {
  readonly order: Order;
  readonly items: readonly OrderItem[];
}

/**
 * specs/order-management.md #1/#2: GET /admin/orders filters. `search` is a
 * case-insensitive substring match against order number, customer phone, or
 * customer name (an exact/prefix order-number match is just a narrower
 * substring match, so one ILIKE condition per column covers all three).
 * `sort` defaults to `"newest"`, both by `created_at`.
 */
export interface OrderListFilter {
  readonly status?: OrderStatus;
  readonly source?: OrderSource;
  readonly search?: string;
  readonly sort?: "newest" | "oldest";
}

/** Patch applied alongside a status transition — only the fields a given transition legitimately needs to also set. */
export interface OrderStatusPatch {
  readonly cancelledReason?: string | null;
}

export interface OrderPaymentPatch {
  readonly advancePaidPoisha?: number;
}

/**
 * Bound either to the pool (standalone reads/queries — findById and
 * friends) or to a transaction's PoolClient (inside OrderingUnitOfWork.run,
 * for `insert`, which must commit atomically with the order-number
 * reservation) — same `Pool | PoolClient` duck-typing precedent as
 * Inventory's `PgVariantStockRepository`/`PgStockLedgerRepository`.
 *
 * `transitionStatus`/`transitionPaymentStatus` are the optimistic-
 * concurrency guard specs/stock-reservation.md #7's Edge cases describes:
 * a conditional `UPDATE ... WHERE status = :from` (mirroring
 * `VariantStockRepository.tryReserve`'s `WHERE on_hand - reserved >= qty`),
 * returning whether the row actually moved. `ConfirmOrder` and
 * `CancelOrder`/`ConfirmationTimeoutWorker` both call this instead of a
 * blind write, so whichever of them runs first wins the row and the other
 * is told "0 rows affected" — a safe no-op, not an error.
 */
export interface OrderRepository {
  findById(id: string): Promise<OrderWithItems | null>;
  findByOrderNumber(orderNumber: string): Promise<OrderWithItems | null>;
  findByIdempotencyKey(idempotencyKey: string): Promise<OrderWithItems | null>;
  findByPaymentSessionKey(sessionKey: string): Promise<OrderWithItems | null>;

  /** specs/checkout.md #10's "first-time ... order": 0 means this phone has never ordered before. */
  countPriorOrdersForPhone(phone: string): Promise<number>;

  /** specs/checkout.md #7: every other order from this phone placed on/after `since`, keyed by orderId, for duplicate-line-set comparison. */
  findRecentOrderLinesForPhone(
    phone: string,
    since: Date
  ): Promise<ReadonlyMap<string, readonly OrderLineRequest[]>>;

  /** specs/stock-reservation.md #7: orders still Pending confirmation older than the configured timeout. */
  findPendingOlderThan(cutoff: Date): Promise<readonly Order[]>;

  /** specs/order-management.md #1/#2 — GET /admin/orders, with items (same shape the detail route needs). */
  list(filter: OrderListFilter): Promise<readonly OrderWithItems[]>;

  /**
   * Only ever called through the transaction-scoped instance (see
   * OrderingUnitOfWork). Returns `"idempotency_conflict"` instead of
   * throwing a raw pg unique-violation error when a concurrent request with
   * the same idempotency key won the race — same ports-and-adapters
   * discipline as `StockLedgerRepository.insertIfAbsent` returning a
   * boolean rather than leaking a pg error type into the application layer.
   * See place-order.ts for how the caller reacts to this outcome, and
   * PgOrderRepository.insert for the SAVEPOINT this is built on (same
   * "Postgres aborts the whole transaction on any statement error" lesson
   * as PgStockLedgerRepository.insertIfAbsent).
   */
  insert(order: Order, items: readonly OrderItem[]): Promise<"inserted" | "idempotency_conflict">;

  transitionStatus(
    orderId: string,
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    patch?: OrderStatusPatch
  ): Promise<boolean>;

  transitionPaymentStatus(
    orderId: string,
    fromPaymentStatus: PaymentStatus,
    toPaymentStatus: PaymentStatus,
    patch?: OrderPaymentPatch
  ): Promise<boolean>;

  setPaymentSessionKey(orderId: string, sessionKey: string): Promise<void>;
}
