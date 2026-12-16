import { describe, expect, it } from "bun:test";
import { CreateVariant } from "./create-variant";
import { SkuAlreadyExistsError } from "../domain/catalog.errors";
import { FakeProductRepository, FakeProductVariantRepository, buildProduct, buildVariant } from "./testing/fakes";

describe("CreateVariant", () => {
  it("creates a variant on an existing product", async () => {
    const products = new FakeProductRepository();
    const variants = new FakeProductVariantRepository();
    products.seed(buildProduct({ id: "p1" }));
    const create = new CreateVariant(products, variants);

    const variant = await create.execute({
      productId: "p1",
      sku: "SKU-1",
      size: "M",
      colour: "Black",
      pricePoisha: 150000,
    });

    expect(await variants.findById(variant.id)).not.toBeNull();
  });

  it("rejects a SKU already used by another product's variant (test case 3)", async () => {
    const products = new FakeProductRepository();
    const variants = new FakeProductVariantRepository();
    products.seed(buildProduct({ id: "p1" }));
    products.seed(buildProduct({ id: "p2" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1", sku: "SHARED-SKU" }));
    const create = new CreateVariant(products, variants);

    await expect(
      create.execute({ productId: "p2", sku: "SHARED-SKU", size: "S", colour: "Red", pricePoisha: 100000 })
    ).rejects.toThrow(SkuAlreadyExistsError);
  });
});
