import { Inject, Injectable } from "@nestjs/common";
import type { StockMovementLine } from "../domain/inventory.types";
import type { InventoryUnitOfWork } from "../domain/ports/inventory-unit-of-work";
import { INVENTORY_TOKENS } from "../inventory.tokens";

export interface ReleaseStockInput {
  readonly orderId: string;
  readonly lines: readonly StockMovementLine[];
  readonly reason?: string | null;
  readonly actorId?: string | null;
}

/**
 * specs/stock-reservation.md #5 — cancellation, confirmation-timeout
 * expiry, or payment failure before dispatch. One transaction per order.
 * Idempotent per spec #36/test case 8: a retried call for the same
 * (orderId, variantId) is a safe no-op, not an error and not a double
 * decrement of `reserved`.
 */
@Injectable()
export class ReleaseStock {
  constructor(@Inject(INVENTORY_TOKENS.InventoryUnitOfWork) private readonly uow: InventoryUnitOfWork) {}

  async execute(input: ReleaseStockInput): Promise<void> {
    await this.uow.run(async (tx) => {
      for (const line of input.lines) {
        // Ledger write first, stock mutation second — `insertIfAbsent` is
        // the idempotency gate. If this exact (orderId, variantId,
        // "release") was already recorded by an earlier attempt, skip the
        // stock mutation entirely instead of decrementing `reserved` a
        // second time. See reserve-stock.ts for why reference_id is scoped
        // to orderId+variantId rather than orderId alone.
        const inserted = await tx.stockLedger.insertIfAbsent({
          variantId: line.variantId,
          movementType: "release",
          quantity: -line.qty,
          referenceType: "order",
          referenceId: `${input.orderId}:${line.variantId}`,
          note: input.reason ?? null,
          createdBy: input.actorId ?? null,
        });
        if (inserted) {
          await tx.variantStock.release(line.variantId, line.qty);
        }
      }
    });
  }
}
