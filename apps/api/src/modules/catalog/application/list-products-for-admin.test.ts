import { describe, expect, it } from "bun:test";
import { ListProductsForAdmin } from "./list-products-for-admin";
import { FakeProductRepository, buildProduct } from "./testing/fakes";

describe("ListProductsForAdmin", () => {
  it("returns every status when no filter is given", async () => {
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "p1", status: "draft" }));
    products.seed(buildProduct({ id: "p2", status: "published" }));
    const useCase = new ListProductsForAdmin(products);

    const result = await useCase.execute({});

    expect(result.map((p) => p.id).sort()).toEqual(["p1", "p2"]);
  });

  it("filters by status", async () => {
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "p1", status: "draft" }));
    products.seed(buildProduct({ id: "p2", status: "published" }));
    const useCase = new ListProductsForAdmin(products);

    const result = await useCase.execute({ status: "published" });

    expect(result.map((p) => p.id)).toEqual(["p2"]);
  });
});
