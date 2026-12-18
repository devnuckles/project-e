import { describe, expect, it } from "bun:test";
import { GetVariantForOrder } from "./get-variant-for-order";
import { FakeProductRepository, FakeProductVariantRepository, buildProduct, buildVariant } from "./testing/fakes";

describe("GetVariantForOrder", () => {
  function setup() {
    const products = new FakeProductRepository();
    const variants = new FakeProductVariantRepository();
    const useCase = new GetVariantForOrder(variants, products);
    return { products, variants, useCase };
  }

  it("returns price/identity/status for an existing, active, published variant", async () => {
    const { products, variants, useCase } = setup();
    products.seed(buildProduct({ id: "p1", status: "published" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1", sku: "SKU-1", size: "M", pricePoisha: 120000, active: true }));

    const result = await useCase.execute("v1");

    expect(result).toEqual({
      variantId: "v1",
      productId: "p1",
      categoryId: "category-1",
      sku: "SKU-1",
      size: "M",
      pricePoisha: 120000,
      variantActive: true,
      productStatus: "published",
      shippingWeightGrams: null,
    });
  });

  it("still reports an inactive variant or a draft product's variant (never trust the client to have checked) — caller decides purchasability", async () => {
    const { products, variants, useCase } = setup();
    products.seed(buildProduct({ id: "p1", status: "draft" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1", active: false }));

    const result = await useCase.execute("v1");

    expect(result?.variantActive).toBe(false);
    expect(result?.productStatus).toBe("draft");
  });

  it("returns null for an unknown variant", async () => {
    const { useCase } = setup();
    expect(await useCase.execute("missing")).toBeNull();
  });

  it("returns null if the variant's product has been deleted/is missing", async () => {
    const { variants, useCase } = setup();
    variants.seed(buildVariant({ id: "v1", productId: "missing-product" }));
    expect(await useCase.execute("v1")).toBeNull();
  });

  it("executeBulk looks up many variants at once, skipping unknown ids", async () => {
    const { products, variants, useCase } = setup();
    products.seed(buildProduct({ id: "p1", status: "published" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1", sku: "SKU-1" }));
    variants.seed(buildVariant({ id: "v2", productId: "p1", sku: "SKU-2" }));

    const result = await useCase.executeBulk(["v1", "v2", "missing"]);

    expect(result.size).toBe(2);
    expect(result.get("v1")?.sku).toBe("SKU-1");
    expect(result.get("v2")?.sku).toBe("SKU-2");
  });
});
