import { Inject, Injectable } from "@nestjs/common";
import type { StockMovementLine } from "../domain/inventory.types";
import type { InventoryUnitOfWork } from "../domain/ports/inventory-unit-of-work";
import { INVENTORY_TOKENS } from "../inventory.tokens";

export interface DeductStockInput {
  readonly orderId: string;
  readonly lines: readonly StockMovementLine[];
  readonly actorId?: string | null;
}

/**
 * specs/stock-reservation.md #6 — dispatch. Stock is only permanently
 * removed here, never at Confirmed or Packed. One transaction per order.
 * Idempotent per spec #36/test case 8, same mechanism as ReleaseStock: the
 * ledger insert is the gate, the stock mutation only runs if the insert
 * was actually new.
 */
@Injectable()
export class DeductStock {
  constructor(@Inject(INVENTORY_TOKENS.InventoryUnitOfWork) private readonly uow: InventoryUnitOfWork) {}

  async execute(input: DeductStockInput): Promise<void> {
    await this.uow.run(async (tx) => {
      for (const line of input.lines) {
        const inserted = await tx.stockLedger.insertIfAbsent({
          variantId: line.variantId,
          movementType: "sale",
          quantity: -line.qty,
          referenceType: "order",
          referenceId: `${input.orderId}:${line.variantId}`,
          createdBy: input.actorId ?? null,
        });
        if (inserted) {
          await tx.variantStock.deduct(line.variantId, line.qty);
        }
      }
    });
  }
}
