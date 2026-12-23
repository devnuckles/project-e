import { Inject, Injectable } from "@nestjs/common";
import { ReleaseStock } from "../../inventory/application/release-stock";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { OrderRepository } from "../domain/ports/order.repository";
import type { OrderStatus } from "../domain/ordering.types";
import { ORDERING_TOKENS } from "../ordering.tokens";
import { NotifyOrderEvent } from "./notify-order-event";

export interface CancelOrderInput {
  readonly orderId: string;
  readonly reason: string;
  readonly now: Date;
  readonly actorId?: string | null;
  /**
   * specs/order-management.md #6: a human-initiated admin cancel may also
   * cancel an already-`confirmed` order (still pre-fulfilment — nothing is
   * packed before it's confirmed). `ConfirmationTimeoutWorker` must NOT set
   * this: an automated timeout should only ever cancel an order that is
   * still exactly `pending_confirmation` at the moment it runs, never
   * silently auto-cancel an order a human already confirmed. Defaults to
   * `false` so every existing caller keeps its original, narrower guarantee
   * unless it explicitly opts in.
   */
  readonly allowFromConfirmed?: boolean;
}

export interface CancelOrderResult {
  /** False is a safe no-op (order missing, or not in a cancellable status — e.g. a staff ConfirmOrder call already won the race, or the order moved past confirmation), never an error. */
  readonly cancelled: boolean;
}

/**
 * specs/stock-reservation.md #5/#7, #14/#20 and specs/order-management.md #6
 * — cancellation, called by `ConfirmationTimeoutWorker` and by a
 * human-initiated admin cancel. Releases stock via Inventory's
 * `ReleaseStock` — the one shared release path every cancellation source
 * uses, per #12.
 *
 * Cancellable from `pending_confirmation` always, and from `confirmed` only
 * when the caller passes `allowFromConfirmed: true` (see that field's
 * docblock) — never from `packed`/`dispatched`/`delivered`/already-
 * `cancelled`, which stay a safe no-op pending a future fulfilment feature.
 *
 * Race safety: fetches the order first to read its *current* status, but the
 * actual guard against double-processing is `transitionStatus`'s conditional
 * `WHERE status = :from` (the status just read) — if that affects 0 rows
 * (lost the race to a concurrent ConfirmOrder, or already cancelled by a
 * retried call), this returns `{cancelled: false}` and never calls
 * `ReleaseStock`, so stock is never double-released for an order this call
 * didn't actually win the right to cancel.
 */
@Injectable()
export class CancelOrder {
  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    private readonly releaseStock: ReleaseStock,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository,
    private readonly notifyOrderEvent: NotifyOrderEvent
  ) {}

  async execute(input: CancelOrderInput): Promise<CancelOrderResult> {
    const existing = await this.orders.findById(input.orderId);
    const cancellableFrom: readonly OrderStatus[] = input.allowFromConfirmed
      ? ["pending_confirmation", "confirmed"]
      : ["pending_confirmation"];
    if (!existing || !cancellableFrom.includes(existing.order.status)) {
      return { cancelled: false };
    }
    const fromStatus = existing.order.status;

    const transitioned = await this.orders.transitionStatus(input.orderId, fromStatus, "cancelled", {
      cancelledReason: input.reason,
    });
    if (!transitioned) {
      return { cancelled: false };
    }

    await this.releaseStock.execute({
      orderId: input.orderId,
      lines: existing.items.map((item) => ({ variantId: item.variantId, qty: item.quantity })),
      reason: input.reason,
      actorId: input.actorId ?? null,
    });

    await this.auditLog.record({
      actorType: input.actorId ? "staff" : "system",
      actorId: input.actorId ?? null,
      action: "ordering.order_cancelled",
      entityType: "order",
      entityId: input.orderId,
      before: { status: fromStatus },
      after: { status: "cancelled", reason: input.reason },
    });

    // specs/store-settings.md #12's "order_cancelled" template. Best-effort:
    // NotifyOrderEvent never throws, so a notification problem can't turn a
    // successful cancellation into a failed one.
    await this.notifyOrderEvent.execute({
      templateKey: "order_cancelled",
      phone: existing.order.customerPhone,
      variables: {
        customer_name: existing.order.toProps().customerName,
        order_number: existing.order.orderNumber,
        reason: input.reason,
      },
    });

    return { cancelled: true };
  }
}
