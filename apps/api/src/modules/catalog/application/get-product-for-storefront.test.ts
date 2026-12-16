import { describe, expect, it } from "bun:test";
import { GetProductForStorefront } from "./get-product-for-storefront";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import {
  FakeProductImageRepository,
  FakeProductRepository,
  FakeProductVariantRepository,
  FakeSizeChartRepository,
  FakeVariantStockReader,
  buildImage,
  buildProduct,
  buildVariant,
} from "./testing/fakes";

function setup() {
  const products = new FakeProductRepository();
  const variants = new FakeProductVariantRepository();
  const images = new FakeProductImageRepository();
  const sizeCharts = new FakeSizeChartRepository();
  const stockReader = new FakeVariantStockReader();
  const get = new GetProductForStorefront(products, variants, images, sizeCharts, stockReader);
  return { products, variants, images, stockReader, get };
}

describe("GetProductForStorefront", () => {
  it("404s a draft product's slug, same as a non-existent one (test case 5)", async () => {
    const { products, get } = setup();
    products.seed(buildProduct({ id: "p1", slug: "draft-product", status: "draft" }));

    await expect(get.execute("draft-product")).rejects.toThrow(NotFoundDomainError);
    await expect(get.execute("does-not-exist")).rejects.toThrow(NotFoundDomainError);
  });

  it("returns a published product with live stock status per variant", async () => {
    const { products, variants, images, stockReader, get } = setup();
    products.seed(buildProduct({ id: "p1", slug: "live-product", status: "published" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1" }));
    stockReader.set("v1", 3);

    const result = await get.execute("live-product");

    expect(result.variants[0]?.stockStatus).toBe("in_stock");
  });

  it("fails open (unknown, not sold out) when stock status can't be determined yet", async () => {
    const { products, variants, images, get } = setup();
    products.seed(buildProduct({ id: "p1", slug: "live-product", status: "published" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1" }));

    const result = await get.execute("live-product");

    expect(result.variants[0]?.stockStatus).toBe("unknown");
  });
});
