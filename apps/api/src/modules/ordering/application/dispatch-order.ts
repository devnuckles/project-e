import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { OrderRepository } from "../domain/ports/order.repository";
import { ORDERING_TOKENS } from "../ordering.tokens";

export interface DispatchOrderInput {
  readonly orderId: string;
  readonly now: Date;
  readonly actorId?: string | null;
}

export interface DispatchOrderResult {
  /** False means the order was no longer `packed` at the moment of this call — e.g. a concurrent booking attempt already won the race (specs/courier-booking.md test case 10). Never throws for that case: BookCourier's own idempotent-booking guard is what actually prevents a double consignment; this is just the status side of that same race. */
  readonly dispatched: boolean;
}

/**
 * specs/courier-booking.md #4: a successful courier booking is the dispatch
 * event — "Judgment calls locked in for this build" decided this explicitly
 * (booking moves the order straight to `Dispatched`, no separate manual
 * dispatch step). Exported from OrderingModule so Courier's `BookCourier`
 * can call it in-process after a successful gateway booking, same pattern as
 * `ConfirmOrder`/`CancelOrder`.
 *
 * Mirrors `ConfirmOrder`'s atomic conditional-update idiom exactly:
 * `transitionStatus` is `UPDATE ... WHERE status = 'packed'`, so this can
 * never dispatch an order a concurrent caller already moved off `packed`
 * (including another dispatch attempt), and vice versa.
 */
@Injectable()
export class DispatchOrder {
  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: DispatchOrderInput): Promise<DispatchOrderResult> {
    const dispatched = await this.orders.transitionStatus(input.orderId, "packed", "dispatched");
    if (dispatched) {
      await this.auditLog.record({
        actorType: input.actorId ? "staff" : "system",
        actorId: input.actorId ?? null,
        action: "ordering.order_dispatched",
        entityType: "order",
        entityId: input.orderId,
        before: { status: "packed" },
        after: { status: "dispatched" },
      });
    }
    return { dispatched };
  }
}
