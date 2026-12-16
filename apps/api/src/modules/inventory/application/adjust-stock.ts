import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import type { AdjustmentReason } from "../domain/inventory.types";
import type { VariantStock } from "../domain/variant-stock.entity";
import type { InventoryUnitOfWork } from "../domain/ports/inventory-unit-of-work";
import { INVENTORY_TOKENS } from "../inventory.tokens";

export interface AdjustStockInput {
  readonly variantId: string;
  readonly delta: number;
  readonly reason: AdjustmentReason;
  readonly note?: string | null;
  readonly actorId: string;
}

/**
 * specs/stock-reservation.md #9 — Owner/Manager only (role enforcement is
 * the controller's job via @Roles, same split as every Catalog use case:
 * application layer trusts its caller). Writes one `adjustment` ledger row
 * and updates `on_hand` directly, then records the before/after values to
 * the shared AuditLogRepository (AGENTS.md: "every change to stock...
 * records who, what, when, before and after").
 *
 * The CHECK (on_hand - reserved >= 0) constraint is kept in the migration
 * as defense in depth, but `StockBelowReservedError` is raised by
 * `VariantStockRepository.adjustOnHand` from an application-level
 * pre-check under a row lock, not by catching the constraint violation —
 * see `PgVariantStockRepository.adjustOnHand`'s docblock for why: Postgres
 * aborts the *entire* transaction on any statement error, so catching the
 * CHECK violation here would also poison the ledger insert this use case
 * needs to run in the same transaction.
 */
@Injectable()
export class AdjustStock {
  constructor(
    @Inject(INVENTORY_TOKENS.InventoryUnitOfWork) private readonly uow: InventoryUnitOfWork,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: AdjustStockInput): Promise<VariantStock> {
    if (!Number.isInteger(input.delta) || input.delta === 0) {
      throw new ValidationDomainError("Adjustment delta must be a non-zero integer.");
    }

    const after = await this.uow.run(async (tx) => {
      const updated = await tx.variantStock.adjustOnHand(input.variantId, input.delta);

      // Each adjustment is a fresh, deliberate staff action — unlike
      // release/deduct, it must never be deduped against a prior call, so
      // referenceId is a new id per call rather than anything derived from
      // caller-supplied input.
      await tx.stockLedger.insertIfAbsent({
        variantId: input.variantId,
        movementType: "adjustment",
        quantity: input.delta,
        referenceType: "adjustment",
        referenceId: randomUUID(),
        note: input.note ? `${input.reason}: ${input.note}` : input.reason,
        createdBy: input.actorId,
      });

      return updated;
    });

    const beforeOnHand = after.onHand - input.delta;
    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "inventory.stock_adjusted",
      entityType: "variant_stock",
      entityId: input.variantId,
      before: { onHand: beforeOnHand, reserved: after.reserved, reason: input.reason },
      after: { onHand: after.onHand, reserved: after.reserved },
    });

    return after;
  }
}
