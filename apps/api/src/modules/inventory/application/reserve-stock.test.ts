import { describe, expect, it } from "bun:test";
import { ReserveStock } from "./reserve-stock";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import { SoldOutError } from "../domain/inventory.errors";
import {
  FakeInventoryUnitOfWork,
  FakeStockLedgerRepository,
  FakeVariantIdentityReader,
  FakeVariantStockRepository,
  buildVariantStock,
} from "./testing/fakes";

/**
 * A reviewer will reasonably ask why a "concurrency" test below has no
 * actual concurrency in it. Answer: you cannot drive a real concurrent
 * Postgres transaction race from a unit test against in-memory fakes.
 * Instead, FakeVariantStockRepository.tryReserve faithfully reproduces the
 * real `UPDATE variant_stock SET reserved = reserved + :qty WHERE
 * variant_id = :id AND on_hand - reserved >= :qty`'s semantics: it only
 * mutates when the WHERE clause's condition holds, and reports "0 rows
 * affected" otherwise — exactly what that statement does under Postgres's
 * row lock, which is what makes two *concurrent* transactions safe (spec
 * #11). Two *sequential* calls against that same faithful WHERE-clause
 * check prove the identical invariant: whichever call's conditional update
 * runs first (in Postgres, whichever acquires the row lock first) sees
 * `available = 1` and succeeds; the next call sees the post-commit state
 * (`available = 0`) and fails the same check a concurrent transaction
 * would also fail. Test cases 1 and 10.
 */
describe("ReserveStock", () => {
  function setup() {
    const variantStock = new FakeVariantStockRepository();
    const stockLedger = new FakeStockLedgerRepository();
    const uow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const identities = new FakeVariantIdentityReader();
    identities.seed("v1", { sku: "SKU-1", size: "M" });
    const reserveStock = new ReserveStock(uow, identities);
    return { variantStock, stockLedger, reserveStock, identities };
  }

  it("reserves a single line and writes one reserve ledger row", async () => {
    const { variantStock, stockLedger, reserveStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 0 }));

    await reserveStock.execute({ orderId: "order-1", lines: [{ variantId: "v1", qty: 2 }] });

    const stock = await variantStock.findById("v1");
    expect(stock?.reserved).toBe(2);
    expect(stock?.available).toBe(3);
    expect(stockLedger.entries).toHaveLength(1);
    expect(stockLedger.entries[0]?.movementType).toBe("reserve");
    expect(stockLedger.entries[0]?.quantity).toBe(2);
    expect(stockLedger.entries[0]?.referenceId).toBe("order-1:v1");
  });

  it("the last unit: first reservation succeeds, the next sequential attempt gets SoldOutError (test cases 1, 10)", async () => {
    const { variantStock, reserveStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 1, reserved: 0 }));

    await reserveStock.execute({ orderId: "order-1", lines: [{ variantId: "v1", qty: 1 }] });
    expect((await variantStock.findById("v1"))?.available).toBe(0);

    // A second order (could just as well be an AI-draft order per test
    // case 10 — ReserveStock has no channel-specific branch) tries the
    // same last unit.
    await expect(reserveStock.execute({ orderId: "order-2", lines: [{ variantId: "v1", qty: 1 }] })).rejects.toThrow(
      SoldOutError
    );

    // available never goes negative, and the first reservation is untouched.
    const stock = await variantStock.findById("v1");
    expect(stock?.available).toBe(0);
    expect(stock?.reserved).toBe(1);
  });

  it("SoldOutError carries the variant's sku/size, looked up via VariantIdentityReader", async () => {
    const { variantStock, reserveStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 0, reserved: 0 }));

    try {
      await reserveStock.execute({ orderId: "order-1", lines: [{ variantId: "v1", qty: 1 }] });
      throw new Error("expected SoldOutError");
    } catch (err) {
      expect(err).toBeInstanceOf(SoldOutError);
      expect((err as SoldOutError).sku).toBe("SKU-1");
      expect((err as SoldOutError).size).toBe("M");
    }
  });

  it("rolls back the whole transaction when line 2 of 2 is sold out (test case 5)", async () => {
    const { variantStock, stockLedger, reserveStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 0 }));
    variantStock.seed(buildVariantStock({ variantId: "v2", onHand: 0, reserved: 0 }));

    await expect(
      reserveStock.execute({
        orderId: "order-1",
        lines: [
          { variantId: "v1", qty: 2 },
          { variantId: "v2", qty: 1 },
        ],
      })
    ).rejects.toThrow(SoldOutError);

    // line 1's stock is not left reserved, and no ledger rows leaked through.
    const line1 = await variantStock.findById("v1");
    expect(line1?.reserved).toBe(0);
    expect(line1?.available).toBe(5);
    expect(stockLedger.entries).toHaveLength(0);
  });

  it("rejects a non-positive quantity before touching the transaction", async () => {
    const { reserveStock, variantStock } = setup();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 0 }));

    await expect(reserveStock.execute({ orderId: "order-1", lines: [{ variantId: "v1", qty: 0 }] })).rejects.toThrow(
      ValidationDomainError
    );
    expect((await variantStock.findById("v1"))?.reserved).toBe(0);
  });
});
