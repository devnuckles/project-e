import { describe, expect, it } from "bun:test";
import { DeductStock } from "./deduct-stock";
import { FakeInventoryUnitOfWork, FakeStockLedgerRepository, FakeVariantStockRepository, buildVariantStock } from "./testing/fakes";

describe("DeductStock", () => {
  function setup() {
    const variantStock = new FakeVariantStockRepository();
    const stockLedger = new FakeStockLedgerRepository();
    const uow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const deductStock = new DeductStock(uow);
    return { variantStock, stockLedger, deductStock };
  }

  it("reserve -> dispatch -> on_hand and reserved both decrease by the sold quantity; ledger shows one sale row (test case 4)", async () => {
    const { variantStock, stockLedger, deductStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));

    await deductStock.execute({ orderId: "order-1", lines: [{ variantId: "v1", qty: 2 }] });

    const stock = await variantStock.findById("v1");
    expect(stock?.onHand).toBe(3);
    expect(stock?.reserved).toBe(0);
    expect(stockLedger.entries).toHaveLength(1);
    expect(stockLedger.entries[0]?.movementType).toBe("sale");
    expect(stockLedger.entries[0]?.quantity).toBe(-2);
  });

  it("retrying the same deduct call twice for one order is a no-op the second time (test case 8)", async () => {
    const { variantStock, stockLedger, deductStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));
    const input = { orderId: "order-1", lines: [{ variantId: "v1", qty: 2 }] };

    await deductStock.execute(input);
    await deductStock.execute(input);

    const stock = await variantStock.findById("v1");
    expect(stock?.onHand).toBe(3); // not deducted twice
    expect(stock?.reserved).toBe(0);
    expect(stockLedger.entries).toHaveLength(1);
  });
});
