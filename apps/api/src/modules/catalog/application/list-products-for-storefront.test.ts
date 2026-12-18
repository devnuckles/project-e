import { describe, expect, it } from "bun:test";
import { ListProductsForStorefront } from "./list-products-for-storefront";
import {
  FakeProductImageRepository,
  FakeProductRepository,
  FakeProductVariantRepository,
  FakeVariantStockReader,
  buildImage,
  buildProduct,
  buildVariant,
} from "./testing/fakes";

function setup() {
  const products = new FakeProductRepository();
  const variants = new FakeProductVariantRepository();
  const images = new FakeProductImageRepository();
  const stockReader = new FakeVariantStockReader();
  const list = new ListProductsForStorefront(products, variants, images, stockReader);
  return { products, variants, images, stockReader, list };
}

describe("ListProductsForStorefront", () => {
  it("never returns a draft or scheduled product", async () => {
    const { products, list } = setup();
    products.seed(buildProduct({ id: "p1", status: "draft" }));
    products.seed(buildProduct({ id: "p2", status: "scheduled" }));

    expect(await list.execute({})).toHaveLength(0);
  });

  it("reflects the current stock status on each call, not a cached value (test case 6)", async () => {
    const { products, variants, images, stockReader, list } = setup();
    products.seed(buildProduct({ id: "p1", status: "published" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1" }));

    stockReader.set("v1", 5);
    const first = await list.execute({});
    expect(first[0]?.variants[0]?.stockStatus).toBe("in_stock");

    stockReader.set("v1", 0);
    const second = await list.execute({});
    expect(second[0]?.variants[0]?.stockStatus).toBe("sold_out");
  });

  it("inStockOnly drops products with no in-stock (or unknown) variant", async () => {
    const { products, variants, images, stockReader, list } = setup();
    products.seed(buildProduct({ id: "p1", status: "published" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1" }));
    stockReader.set("v1", 0);

    expect(await list.execute({ inStockOnly: true })).toHaveLength(0);
  });

  it("featured filters to only admin-curated bestsellers (specs/merchandising.md #1)", async () => {
    const { products, variants, images, list } = setup();
    products.seed(buildProduct({ id: "p1", status: "published", featured: true }));
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1" }));
    products.seed(buildProduct({ id: "p2", status: "published", featured: false }));
    variants.seed(buildVariant({ id: "v2", productId: "p2" }));
    images.seed(buildImage({ id: "i2", productId: "p2" }));

    const result = await list.execute({ featured: true });
    expect(result.map((r) => r.product.id)).toEqual(["p1"]);
  });
});
