import { describe, expect, it } from "bun:test";
import { AdjustStock } from "./adjust-stock";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import { StockBelowReservedError } from "../domain/inventory.errors";
import {
  FakeAuditLogRepository,
  FakeInventoryUnitOfWork,
  FakeStockLedgerRepository,
  FakeVariantStockRepository,
  buildVariantStock,
} from "./testing/fakes";

describe("AdjustStock", () => {
  function setup() {
    const variantStock = new FakeVariantStockRepository();
    const stockLedger = new FakeStockLedgerRepository();
    const uow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const auditLog = new FakeAuditLogRepository();
    const adjustStock = new AdjustStock(uow, auditLog);
    return { variantStock, stockLedger, auditLog, adjustStock };
  }

  it("applies a positive adjustment and writes an adjustment ledger row + audit log entry", async () => {
    const { variantStock, stockLedger, auditLog, adjustStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 1 }));

    const result = await adjustStock.execute({
      variantId: "v1",
      delta: 10,
      reason: "count_correction",
      actorId: "staff-1",
    });

    expect(result.onHand).toBe(15);
    expect(stockLedger.entries).toHaveLength(1);
    expect(stockLedger.entries[0]?.movementType).toBe("adjustment");
    expect(stockLedger.entries[0]?.quantity).toBe(10);
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]?.action).toBe("inventory.stock_adjusted");
    expect(auditLog.entries[0]?.before).toEqual({ onHand: 5, reserved: 1, reason: "count_correction" });
    expect(auditLog.entries[0]?.after).toEqual({ onHand: 15, reserved: 1 });
  });

  it("rejects an adjustment that would drop on_hand below reserved (test case 6)", async () => {
    const { variantStock, stockLedger, auditLog, adjustStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 3 }));

    await expect(
      adjustStock.execute({ variantId: "v1", delta: -4, reason: "damage", actorId: "staff-1" })
    ).rejects.toThrow(StockBelowReservedError);

    // nothing mutated, nothing logged
    expect((await variantStock.findById("v1"))?.onHand).toBe(5);
    expect(stockLedger.entries).toHaveLength(0);
    expect(auditLog.entries).toHaveLength(0);
  });

  it("rejects a zero delta", async () => {
    const { adjustStock } = setup();
    await expect(
      adjustStock.execute({ variantId: "v1", delta: 0, reason: "other", actorId: "staff-1" })
    ).rejects.toThrow(ValidationDomainError);
  });
});
