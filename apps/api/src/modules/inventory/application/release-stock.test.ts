import { describe, expect, it } from "bun:test";
import { ReleaseStock } from "./release-stock";
import { FakeInventoryUnitOfWork, FakeStockLedgerRepository, FakeVariantStockRepository, buildVariantStock } from "./testing/fakes";

describe("ReleaseStock", () => {
  function setup() {
    const variantStock = new FakeVariantStockRepository();
    const stockLedger = new FakeStockLedgerRepository();
    const uow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const releaseStock = new ReleaseStock(uow);
    return { variantStock, stockLedger, releaseStock };
  }

  it("reserve -> cancel -> variant becomes available again at the same quantity (test case 2)", async () => {
    const { variantStock, stockLedger, releaseStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));

    await releaseStock.execute({ orderId: "order-1", lines: [{ variantId: "v1", qty: 2 }], reason: "cancelled" });

    const stock = await variantStock.findById("v1");
    expect(stock?.reserved).toBe(0);
    expect(stock?.available).toBe(5);
    expect(stockLedger.entries).toHaveLength(1);
    expect(stockLedger.entries[0]?.movementType).toBe("release");
    expect(stockLedger.entries[0]?.quantity).toBe(-2);
  });

  it("retrying the same release call twice for one order is a no-op the second time (test case 8)", async () => {
    const { variantStock, stockLedger, releaseStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));
    const input = { orderId: "order-1", lines: [{ variantId: "v1", qty: 2 }] };

    await releaseStock.execute(input);
    await releaseStock.execute(input); // retried worker / duplicate webhook, etc.

    const stock = await variantStock.findById("v1");
    expect(stock?.reserved).toBe(0); // not decremented twice
    expect(stock?.available).toBe(5);
    expect(stockLedger.entries).toHaveLength(1); // no double ledger row either
  });

  it("releases each line of a multi-line order independently", async () => {
    const { variantStock, releaseStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 1 }));
    variantStock.seed(buildVariantStock({ variantId: "v2", onHand: 3, reserved: 1 }));

    await releaseStock.execute({
      orderId: "order-1",
      lines: [
        { variantId: "v1", qty: 1 },
        { variantId: "v2", qty: 1 },
      ],
    });

    expect((await variantStock.findById("v1"))?.reserved).toBe(0);
    expect((await variantStock.findById("v2"))?.reserved).toBe(0);
  });
});
