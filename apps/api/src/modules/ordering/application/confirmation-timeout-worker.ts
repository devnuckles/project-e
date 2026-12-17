import { Inject, Injectable } from "@nestjs/common";
import type { OrderRepository } from "../domain/ports/order.repository";
import { ORDERING_TOKENS } from "../ordering.tokens";
import { CancelOrder } from "./cancel-order";
import type { OrderingConfig } from "./ordering-config";

export interface ConfirmationTimeoutResult {
  readonly orderId: string;
  readonly cancelled: boolean;
}

/**
 * specs/stock-reservation.md #7: finds `Pending confirmation` orders older
 * than the configured timeout (default 24h, specs/checkout.md #15 points
 * here for "confirmation timeout, cancellation, and stock release").
 *
 * Deliberately **not** wired to `@nestjs/schedule`, a cron trigger, or
 * anything else that runs it automatically — this is an injectable class
 * with a plain `execute(now)` method, exactly as this task's instructions
 * require. A human decides how it's actually scheduled later (a cron-style
 * job runner, a container sidecar, `pm2`'s cron restart, etc.) — wiring
 * that up is explicitly out of scope here.
 *
 * Race safety: this calls `CancelOrder` per order, which re-checks the
 * order is still `pending_confirmation` via its own conditional
 * `transitionStatus` call at the moment it runs — so a staff confirmation
 * (or another run of this same worker, if triggered twice concurrently)
 * racing this loop cannot double-cancel or double-release the same order
 * (specs/stock-reservation.md #7's Edge cases, test case 9).
 */
@Injectable()
export class ConfirmationTimeoutWorker {
  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    @Inject(ORDERING_TOKENS.Config) private readonly config: OrderingConfig,
    private readonly cancelOrder: CancelOrder
  ) {}

  async execute(now: Date): Promise<readonly ConfirmationTimeoutResult[]> {
    const cutoff = new Date(now.getTime() - this.config.confirmationTimeoutHours * 60 * 60 * 1000);
    const due = await this.orders.findPendingOlderThan(cutoff);

    const results: ConfirmationTimeoutResult[] = [];
    for (const order of due) {
      const { cancelled } = await this.cancelOrder.execute({
        orderId: order.id,
        reason: "confirmation_timeout",
        now,
      });
      results.push({ orderId: order.id, cancelled });
    }
    return results;
  }
}
