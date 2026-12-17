import { Inject, Injectable } from "@nestjs/common";
import { ReleaseStock } from "../../inventory/application/release-stock";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { OrderRepository } from "../domain/ports/order.repository";
import { ORDERING_TOKENS } from "../ordering.tokens";

export interface CancelOrderInput {
  readonly orderId: string;
  readonly reason: string;
  readonly now: Date;
  readonly actorId?: string | null;
}

export interface CancelOrderResult {
  /** False is a safe no-op (order missing, or no longer `pending_confirmation` — e.g. a staff ConfirmOrder call already won the race), never an error. */
  readonly cancelled: boolean;
}

/**
 * specs/stock-reservation.md #5/#7, #14/#20 — cancellation, called by both
 * `ConfirmationTimeoutWorker` and (later) a human-initiated admin cancel.
 * Releases stock via Inventory's `ReleaseStock` — the one shared release
 * path every cancellation source uses, per #12.
 *
 * Race safety: fetches the order first, but the actual guard against
 * double-processing is `transitionStatus`'s conditional
 * `WHERE status = 'pending_confirmation'` — if that affects 0 rows (lost
 * the race to a concurrent ConfirmOrder, or already cancelled by a retried
 * call), this returns `{cancelled: false}` and never calls `ReleaseStock`,
 * so stock is never double-released for an order this call didn't actually
 * win the right to cancel.
 */
@Injectable()
export class CancelOrder {
  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    private readonly releaseStock: ReleaseStock,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: CancelOrderInput): Promise<CancelOrderResult> {
    const existing = await this.orders.findById(input.orderId);
    if (!existing || existing.order.status !== "pending_confirmation") {
      return { cancelled: false };
    }

    const transitioned = await this.orders.transitionStatus(input.orderId, "pending_confirmation", "cancelled", {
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
      before: { status: "pending_confirmation" },
      after: { status: "cancelled", reason: input.reason },
    });

    return { cancelled: true };
  }
}
