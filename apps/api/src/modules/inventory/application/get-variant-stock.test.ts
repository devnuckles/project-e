import { describe, expect, it } from "bun:test";
import { GetVariantStock } from "./get-variant-stock";
import { FakeVariantStockRepository, buildVariantStock } from "./testing/fakes";

describe("GetVariantStock", () => {
  it("returns onHand/reserved/available for a known variant", async () => {
    const variantStock = new FakeVariantStockRepository();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 10, reserved: 3 }));
    const get = new GetVariantStock(variantStock);

    const result = await get.execute("v1");

    expect(result).toEqual({ variantId: "v1", onHand: 10, reserved: 3, available: 7 });
  });

  it("returns null for an unknown variant", async () => {
    const variantStock = new FakeVariantStockRepository();
    const get = new GetVariantStock(variantStock);

    expect(await get.execute("missing")).toBeNull();
  });

  it("executeBulk returns a map covering only the known variants", async () => {
    const variantStock = new FakeVariantStockRepository();
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 1 }));
    const get = new GetVariantStock(variantStock);

    const result = await get.executeBulk(["v1", "missing"]);

    expect(result.get("v1")).toEqual({ variantId: "v1", onHand: 5, reserved: 1, available: 4 });
    expect(result.has("missing")).toBe(false);
  });
});
