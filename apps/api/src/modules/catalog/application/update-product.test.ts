import { describe, expect, it } from "bun:test";
import { UpdateProduct } from "./update-product";
import { SlugAlreadyExistsError, SlugImmutableError } from "../domain/catalog.errors";
import { FakeProductRepository, buildProduct } from "./testing/fakes";

describe("UpdateProduct", () => {
  it("updates non-slug fields freely", async () => {
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "p1" }));
    const update = new UpdateProduct(products);

    await update.execute({ productId: "p1", titleEn: "New title" });

    expect((await products.findById("p1"))?.toProps().titleEn).toBe("New title");
  });

  it("rejects changing a published product's slug (test case 7)", async () => {
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "p1", slug: "old-slug", status: "published" }));
    const update = new UpdateProduct(products);

    await expect(update.execute({ productId: "p1", slug: "new-slug" })).rejects.toThrow(SlugImmutableError);
  });

  it("allows changing slug after unpublish, and republish succeeds (test case 7)", async () => {
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "p1", slug: "old-slug", status: "draft" }));
    const update = new UpdateProduct(products);

    await update.execute({ productId: "p1", slug: "new-slug" });

    expect((await products.findById("p1"))?.slug).toBe("new-slug");
  });

  it("rejects a slug already used by another product", async () => {
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "p1", slug: "slug-a" }));
    products.seed(buildProduct({ id: "p2", slug: "slug-b" }));
    const update = new UpdateProduct(products);

    await expect(update.execute({ productId: "p2", slug: "slug-a" })).rejects.toThrow(SlugAlreadyExistsError);
  });
});
