import { Inject, Injectable } from "@nestjs/common";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import { SoldOutError } from "../domain/inventory.errors";
import type { StockMovementLine } from "../domain/inventory.types";
import type { InventoryUnitOfWork } from "../domain/ports/inventory-unit-of-work";
import type { VariantIdentityReader } from "../domain/ports/variant-identity-reader";
import { INVENTORY_TOKENS } from "../inventory.tokens";

export interface ReserveStockInput {
  readonly orderId: string;
  readonly lines: readonly StockMovementLine[];
  readonly actorId?: string | null;
}

/**
 * specs/stock-reservation.md #3/#4/#12 — the one shared reservation path
 * every order source (website, AI draft, staff order, exchange) must call;
 * there is no channel-specific copy of this logic. Every line is attempted
 * inside one transaction; the first line whose conditional update affects
 * 0 rows throws `SoldOutError` for that line, which aborts the whole
 * transaction — including lines already reserved earlier in this same
 * call (spec #4).
 */
@Injectable()
export class ReserveStock {
  constructor(
    @Inject(INVENTORY_TOKENS.InventoryUnitOfWork) private readonly uow: InventoryUnitOfWork,
    @Inject(INVENTORY_TOKENS.VariantIdentityReader) private readonly identities: VariantIdentityReader
  ) {}

  async execute(input: ReserveStockInput): Promise<void> {
    if (input.lines.length === 0) return;
    for (const line of input.lines) {
      if (!Number.isInteger(line.qty) || line.qty <= 0) {
        throw new ValidationDomainError(
          `Reservation quantity must be a positive integer (variant ${line.variantId}).`
        );
      }
    }

    await this.uow.run(async (tx) => {
      for (const line of input.lines) {
        const reserved = await tx.variantStock.tryReserve(line.variantId, line.qty);
        if (!reserved) {
          const identity = await this.identities.getIdentity(line.variantId);
          throw new SoldOutError(identity?.sku ?? line.variantId, identity?.size ?? "unknown");
        }

        // Idempotency-key scoping judgment call (spec #36 only explicitly
        // requires this for release/deduct retries, but the same scoping
        // is applied here for consistency and defence in depth): the
        // unique constraint is on (reference_type, reference_id,
        // movement_type), and reference_id is scoped to `${orderId}:
        // ${variantId}`, not orderId alone. A multi-line order needs each
        // line's ledger row to be distinguishable from its siblings' — if
        // reference_id were just orderId, a legitimate 2-line order would
        // collide with itself on the second line's insert. Scoping by
        // variant too means a verbatim-retried line collides only with its
        // own prior row, which is exactly the idempotent-retry behaviour
        // release/deduct rely on (see release-stock.ts).
        await tx.stockLedger.insertIfAbsent({
          variantId: line.variantId,
          movementType: "reserve",
          quantity: line.qty,
          referenceType: "order",
          referenceId: `${input.orderId}:${line.variantId}`,
          createdBy: input.actorId ?? null,
        });
      }
    });
  }
}
