import type { Pool, PoolClient, QueryResultRow } from "pg";
import { Order, type OrderProps } from "../domain/order.entity";
import { OrderItem, type OrderItemProps } from "../domain/order-item.entity";
import type {
  OrderListFilter,
  OrderPaymentPatch,
  OrderRepository,
  OrderStatusPatch,
  OrderWithItems,
} from "../domain/ports/order.repository";
import type { OrderLineRequest, OrderStatus, PaymentStatus } from "../domain/ordering.types";

type Queryable = Pool | PoolClient;

/** Postgres's unique_violation SQLSTATE code — see pg-stock-ledger.repository.ts's precedent. */
const UNIQUE_VIOLATION = "23505";

function isUniqueViolationOn(err: unknown, constraintName: string): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === UNIQUE_VIOLATION &&
    (err as { constraint?: string }).constraint === constraintName
  );
}

interface OrderRow extends QueryResultRow {
  id: string;
  order_number: string;
  status: OrderStatus;
  source: OrderProps["source"];
  idempotency_key: string;
  ai_draft: boolean;
  customer_name: string;
  customer_phone: string;
  address_line: string;
  district: string;
  thana: string;
  delivery_zone: string;
  delivery_charge_poisha: number;
  coupon_code: string | null;
  discount_poisha: number;
  subtotal_poisha: number;
  total_poisha: number;
  payment_method: OrderProps["paymentMethod"];
  payment_status: PaymentStatus;
  advance_paid_poisha: number;
  payment_gateway_session_key: string | null;
  consent_terms_at: Date;
  consent_marketing_at: Date | null;
  risk_flags: OrderProps["riskFlags"];
  cancelled_reason: string | null;
  created_at: Date;
  updated_at: Date;
}

interface OrderItemRow extends QueryResultRow {
  id: string;
  order_id: string;
  variant_id: string;
  sku: string;
  size: string;
  quantity: number;
  unit_price_poisha: number;
  line_total_poisha: number;
}

/**
 * Bound either to the pool (standalone reads — GetOrderForTracking,
 * InitPaymentSession, ProcessPaymentWebhook, ConfirmOrder/CancelOrder,
 * ConfirmationTimeoutWorker) or to a transaction's PoolClient (inside
 * OrderingUnitOfWork.run, as tx.orders, for `insert` only) — same
 * `Pool | PoolClient` duck-typing precedent as Inventory's
 * PgVariantStockRepository/PgStockLedgerRepository.
 */
export class PgOrderRepository implements OrderRepository {
  constructor(private readonly db: Queryable) {}

  async findById(id: string): Promise<OrderWithItems | null> {
    return this.findOne("id", id);
  }

  async findByOrderNumber(orderNumber: string): Promise<OrderWithItems | null> {
    return this.findOne("order_number", orderNumber);
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<OrderWithItems | null> {
    return this.findOne("idempotency_key", idempotencyKey);
  }

  async findByPaymentSessionKey(sessionKey: string): Promise<OrderWithItems | null> {
    return this.findOne("payment_gateway_session_key", sessionKey);
  }

  private async findOne(column: "id" | "order_number" | "idempotency_key" | "payment_gateway_session_key", value: string): Promise<OrderWithItems | null> {
    const result = await this.db.query<OrderRow>(`SELECT * FROM orders WHERE ${column} = $1`, [value]);
    const row = result.rows[0];
    if (!row) return null;
    const items = await this.db.query<OrderItemRow>("SELECT * FROM order_items WHERE order_id = $1", [row.id]);
    return { order: new Order(toOrderProps(row)), items: items.rows.map((r) => new OrderItem(toOrderItemProps(r))) };
  }

  async countPriorOrdersForPhone(phone: string): Promise<number> {
    const result = await this.db.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM orders WHERE customer_phone = $1",
      [phone]
    );
    return Number(result.rows[0]?.count ?? "0");
  }

  async findRecentOrderLinesForPhone(
    phone: string,
    since: Date
  ): Promise<ReadonlyMap<string, readonly OrderLineRequest[]>> {
    const result = await this.db.query<{ order_id: string; variant_id: string; quantity: number }>(
      `SELECT oi.order_id, oi.variant_id, oi.quantity
       FROM orders o JOIN order_items oi ON oi.order_id = o.id
       WHERE o.customer_phone = $1 AND o.created_at >= $2`,
      [phone, since]
    );
    const grouped = new Map<string, OrderLineRequest[]>();
    for (const row of result.rows) {
      const lines = grouped.get(row.order_id) ?? [];
      lines.push({ variantId: row.variant_id, quantity: row.quantity });
      grouped.set(row.order_id, lines);
    }
    return grouped;
  }

  async findPendingOlderThan(cutoff: Date): Promise<readonly Order[]> {
    const result = await this.db.query<OrderRow>(
      "SELECT * FROM orders WHERE status = 'pending_confirmation' AND created_at < $1",
      [cutoff]
    );
    return result.rows.map((row) => new Order(toOrderProps(row)));
  }

  /**
   * Wraps both inserts in a SAVEPOINT rather than a bare try/catch — the
   * exact same lesson PgStockLedgerRepository.insertIfAbsent documents:
   * Postgres aborts the whole enclosing transaction on any statement error
   * (including a unique violation) until a ROLLBACK or ROLLBACK TO
   * SAVEPOINT, which would otherwise also discard the order-number counter
   * increment already done earlier in the same transaction. Only call this
   * through the transaction-scoped instance (OrderingUnitOfWork.run) — a
   * bare SAVEPOINT outside a transaction errors.
   */
  /**
   * specs/order-management.md #1/#2 (dynamic-WHERE-builder/parameterized-query
   * pattern — mirrors PgProductRepository.list). Fetches matching orders
   * first, then their items in one batched second query (`WHERE order_id =
   * ANY($1)`) rather than one items query per order, same N+1 avoidance as
   * every other list endpoint in this codebase.
   */
  async list(filter: OrderListFilter): Promise<readonly OrderWithItems[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter.status) {
      params.push(filter.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filter.source) {
      params.push(filter.source);
      conditions.push(`source = $${params.length}`);
    }
    if (filter.search) {
      params.push(`%${filter.search}%`);
      const idx = params.length;
      conditions.push(`(order_number ILIKE $${idx} OR customer_phone ILIKE $${idx} OR customer_name ILIKE $${idx})`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = filter.sort === "oldest" ? "created_at ASC" : "created_at DESC";

    const result = await this.db.query<OrderRow>(`SELECT * FROM orders ${where} ORDER BY ${orderBy}`, params);
    const orders = result.rows.map((row) => new Order(toOrderProps(row)));
    if (orders.length === 0) return [];

    const itemsResult = await this.db.query<OrderItemRow>("SELECT * FROM order_items WHERE order_id = ANY($1)", [
      orders.map((o) => o.id),
    ]);
    const itemsByOrderId = new Map<string, OrderItem[]>();
    for (const row of itemsResult.rows) {
      const list = itemsByOrderId.get(row.order_id) ?? [];
      list.push(new OrderItem(toOrderItemProps(row)));
      itemsByOrderId.set(row.order_id, list);
    }
    return orders.map((order) => ({ order, items: itemsByOrderId.get(order.id) ?? [] }));
  }

  async insert(order: Order, items: readonly OrderItem[]): Promise<"inserted" | "idempotency_conflict"> {
    const props = order.toProps();
    await this.db.query("SAVEPOINT orders_insert");
    try {
      await this.db.query(
        `INSERT INTO orders (
          id, order_number, status, source, idempotency_key, ai_draft, customer_name, customer_phone,
          address_line, district, thana, delivery_zone, delivery_charge_poisha, coupon_code, discount_poisha,
          subtotal_poisha, total_poisha,
          payment_method, payment_status, advance_paid_poisha, payment_gateway_session_key,
          consent_terms_at, consent_marketing_at, risk_flags, cancelled_reason, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27)`,
        [
          props.id,
          props.orderNumber,
          props.status,
          props.source,
          props.idempotencyKey,
          props.aiDraft,
          props.customerName,
          props.customerPhone,
          props.addressLine,
          props.district,
          props.thana,
          props.deliveryZone,
          props.deliveryChargePoisha,
          props.couponCode,
          props.discountPoisha,
          props.subtotalPoisha,
          props.totalPoisha,
          props.paymentMethod,
          props.paymentStatus,
          props.advancePaidPoisha,
          props.paymentGatewaySessionKey,
          props.consentTermsAt,
          props.consentMarketingAt,
          props.riskFlags,
          props.cancelledReason,
          props.createdAt,
          props.updatedAt,
        ]
      );

      for (const item of items) {
        const itemProps = item.toProps();
        await this.db.query(
          `INSERT INTO order_items (id, order_id, variant_id, sku, size, quantity, unit_price_poisha, line_total_poisha)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            itemProps.id,
            itemProps.orderId,
            itemProps.variantId,
            itemProps.sku,
            itemProps.size,
            itemProps.quantity,
            itemProps.unitPricePoisha,
            itemProps.lineTotalPoisha,
          ]
        );
      }

      await this.db.query("RELEASE SAVEPOINT orders_insert");
      return "inserted";
    } catch (err) {
      if (isUniqueViolationOn(err, "orders_idempotency_key_unique")) {
        await this.db.query("ROLLBACK TO SAVEPOINT orders_insert");
        return "idempotency_conflict";
      }
      throw err;
    }
  }

  async transitionStatus(
    orderId: string,
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    patch?: OrderStatusPatch
  ): Promise<boolean> {
    const result = await this.db.query(
      `UPDATE orders SET status = $3, cancelled_reason = COALESCE($4, cancelled_reason), updated_at = now()
       WHERE id = $1 AND status = $2`,
      [orderId, fromStatus, toStatus, patch?.cancelledReason ?? null]
    );
    return (result.rowCount ?? 0) === 1;
  }

  async transitionPaymentStatus(
    orderId: string,
    fromPaymentStatus: PaymentStatus,
    toPaymentStatus: PaymentStatus,
    patch?: OrderPaymentPatch
  ): Promise<boolean> {
    const result = await this.db.query(
      `UPDATE orders SET payment_status = $3, advance_paid_poisha = COALESCE($4, advance_paid_poisha), updated_at = now()
       WHERE id = $1 AND payment_status = $2`,
      [orderId, fromPaymentStatus, toPaymentStatus, patch?.advancePaidPoisha ?? null]
    );
    return (result.rowCount ?? 0) === 1;
  }

  async setPaymentSessionKey(orderId: string, sessionKey: string): Promise<void> {
    await this.db.query("UPDATE orders SET payment_gateway_session_key = $2, updated_at = now() WHERE id = $1", [
      orderId,
      sessionKey,
    ]);
  }
}

function toOrderProps(row: OrderRow): OrderProps {
  return {
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    source: row.source,
    idempotencyKey: row.idempotency_key,
    aiDraft: row.ai_draft,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    addressLine: row.address_line,
    district: row.district,
    thana: row.thana,
    deliveryZone: row.delivery_zone,
    deliveryChargePoisha: row.delivery_charge_poisha,
    couponCode: row.coupon_code,
    discountPoisha: row.discount_poisha,
    subtotalPoisha: row.subtotal_poisha,
    totalPoisha: row.total_poisha,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    advancePaidPoisha: row.advance_paid_poisha,
    paymentGatewaySessionKey: row.payment_gateway_session_key,
    consentTermsAt: row.consent_terms_at,
    consentMarketingAt: row.consent_marketing_at,
    riskFlags: row.risk_flags ?? [],
    cancelledReason: row.cancelled_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toOrderItemProps(row: OrderItemRow): OrderItemProps {
  return {
    id: row.id,
    orderId: row.order_id,
    variantId: row.variant_id,
    sku: row.sku,
    size: row.size,
    quantity: row.quantity,
    unitPricePoisha: row.unit_price_poisha,
    lineTotalPoisha: row.line_total_poisha,
  };
}
