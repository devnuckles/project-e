import { describe, expect, it } from "bun:test";
import { CreateProduct } from "./create-product";
import { SlugAlreadyExistsError } from "../domain/catalog.errors";
import { FakeProductRepository, buildProduct } from "./testing/fakes";

describe("CreateProduct", () => {
  it("creates a new product as draft", async () => {
    const products = new FakeProductRepository();
    const create = new CreateProduct(products);

    const product = await create.execute({ slug: "navy-wide-leg-jeans", categoryId: "cat-1" });

    expect(product.status).toBe("draft");
    expect(await products.findById(product.id)).not.toBeNull();
  });

  it("rejects a slug already used by another product", async () => {
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "p1", slug: "navy-wide-leg-jeans" }));
    const create = new CreateProduct(products);

    await expect(create.execute({ slug: "navy-wide-leg-jeans", categoryId: "cat-1" })).rejects.toThrow(
      SlugAlreadyExistsError
    );
  });
});
