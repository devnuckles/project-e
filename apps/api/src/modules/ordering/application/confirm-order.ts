import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { OrderRepository } from "../domain/ports/order.repository";
import { ORDERING_TOKENS } from "../ordering.tokens";

export interface ConfirmOrderInput {
  readonly orderId: string;
  readonly now: Date;
  readonly actorId?: string | null;
}

export interface ConfirmOrderResult {
  /** False means either the order doesn't exist or it was no longer `pending_confirmation` at the moment of this call — e.g. the confirmation-timeout worker already cancelled it. Never throws for that case: it's the expected, safe outcome of the race specs/stock-reservation.md's Edge cases describes. */
  readonly confirmed: boolean;
}

/**
 * specs/checkout.md's "Users and permissions" names a staff-facing
 * confirm/cancel admin flow, but per this task's scope boundary there is no
 * admin REST surface here — this is the exported, injectable use case a
 * future admin "confirm order" endpoint will call. The only thing that
 * matters for correctness today is the optimistic guard: `transitionStatus`
 * is a conditional `UPDATE ... WHERE status = 'pending_confirmation'`, so
 * this can never "confirm" an order the timeout worker already cancelled a
 * moment earlier, and vice versa (specs/stock-reservation.md #7, test 9).
 */
@Injectable()
export class ConfirmOrder {
  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ConfirmOrderInput): Promise<ConfirmOrderResult> {
    const confirmed = await this.orders.transitionStatus(input.orderId, "pending_confirmation", "confirmed");
    if (confirmed) {
      await this.auditLog.record({
        actorType: input.actorId ? "staff" : "system",
        actorId: input.actorId ?? null,
        action: "ordering.order_confirmed",
        entityType: "order",
        entityId: input.orderId,
        before: { status: "pending_confirmation" },
        after: { status: "confirmed" },
      });
    }
    return { confirmed };
  }
}
