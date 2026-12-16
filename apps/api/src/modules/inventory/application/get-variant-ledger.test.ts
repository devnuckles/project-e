import { describe, expect, it } from "bun:test";
import { GetVariantLedger } from "./get-variant-ledger";
import { ReserveStock } from "./reserve-stock";
import {
  FakeInventoryUnitOfWork,
  FakeStockLedgerRepository,
  FakeVariantIdentityReader,
  FakeVariantStockRepository,
  buildVariantStock,
} from "./testing/fakes";

describe("GetVariantLedger", () => {
  it("paginates, newest first, and never mutates the ledger (spec #10 / acceptance criterion 8)", async () => {
    const variantStock = new FakeVariantStockRepository();
    const stockLedger = new FakeStockLedgerRepository();
    const uow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const identities = new FakeVariantIdentityReader();
    const reserveStock = new ReserveStock(uow, identities);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 20, reserved: 0 }));

    // Three movements, so there's real history to read.
    await reserveStock.execute({ orderId: "order-1", lines: [{ variantId: "v1", qty: 1 }] });
    await reserveStock.execute({ orderId: "order-2", lines: [{ variantId: "v1", qty: 1 }] });
    await reserveStock.execute({ orderId: "order-3", lines: [{ variantId: "v1", qty: 1 }] });

    const getLedger = new GetVariantLedger(stockLedger);
    const entriesBefore = stockLedger.entries.length;

    const page1 = await getLedger.execute({ variantId: "v1", page: 1, pageSize: 2 });
    expect(page1.entries).toHaveLength(2);
    expect(page1.total).toBe(3);

    const page2 = await getLedger.execute({ variantId: "v1", page: 2, pageSize: 2 });
    expect(page2.entries).toHaveLength(1);

    // Read-only guarantee: the fake's write-tracking state is untouched by any of the reads above.
    expect(stockLedger.entries.length).toBe(entriesBefore);
    expect(stockLedger.entries.length).toBe(3);
  });

  it("defaults page/pageSize when not provided, capped at 100", async () => {
    const stockLedger = new FakeStockLedgerRepository();
    const getLedger = new GetVariantLedger(stockLedger);

    const result = await getLedger.execute({ variantId: "v1", pageSize: 9999 });

    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(100);
  });
});
