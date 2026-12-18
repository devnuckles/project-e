import { describe, expect, it } from "bun:test";
import { PublishProduct } from "./publish-product";
import { BrandNameBlockedError, PublishBlockedError } from "../domain/catalog.errors";
import {
  FakeAuditLogRepository,
  FakeBrandNameGuard,
  FakeProductImageRepository,
  FakeProductRepository,
  FakeProductVariantRepository,
  buildImage,
  buildProduct,
  buildVariant,
} from "./testing/fakes";

function setup(blockedTerms: readonly string[] = []) {
  const products = new FakeProductRepository();
  const variants = new FakeProductVariantRepository();
  const images = new FakeProductImageRepository();
  const brandNameGuard = new FakeBrandNameGuard(blockedTerms);
  const auditLog = new FakeAuditLogRepository();
  const publish = new PublishProduct(products, variants, images, brandNameGuard, auditLog);
  return { products, variants, images, auditLog, publish };
}

describe("PublishProduct", () => {
  it("rejects a product missing an image (test case 1)", async () => {
    const { products, variants, publish } = setup();
    const product = buildProduct({ id: "p1" });
    products.seed(product);
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));

    await expect(publish.execute({ productId: "p1", actorId: "staff-1" })).rejects.toThrow(PublishBlockedError);
    try {
      await publish.execute({ productId: "p1", actorId: "staff-1" });
    } catch (error) {
      expect((error as PublishBlockedError).reasons).toContain("at least one image is required");
    }
  });

  it("rejects a title containing a blocked brand term, naming the matched term (test case 2)", async () => {
    const { products, variants, images, publish } = setup(["Zara"]);
    const product = buildProduct({ id: "p1", titleEn: "Zara-style dress" });
    products.seed(product);
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1" }));

    await expect(publish.execute({ productId: "p1", actorId: "staff-1" })).rejects.toThrow(BrandNameBlockedError);
    try {
      await publish.execute({ productId: "p1", actorId: "staff-1" });
    } catch (error) {
      expect((error as BrandNameBlockedError).matchedTerm).toBe("Zara");
    }
  });

  it("publishes and audit-logs when every gate passes", async () => {
    const { products, variants, images, auditLog, publish } = setup();
    products.seed(buildProduct({ id: "p1" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1" }));

    await publish.execute({ productId: "p1", actorId: "staff-1" });

    expect((await products.findById("p1"))?.status).toBe("published");
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]?.action).toBe("catalog.product_published");
  });

  it("sets published_at once on first publish and never resets it on a later re-publish (specs/merchandising.md #3)", async () => {
    const { products, variants, images, publish } = setup();
    products.seed(buildProduct({ id: "p1" }));
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1" }));

    await publish.execute({ productId: "p1", actorId: "staff-1" });
    const firstPublishedAt = (await products.findById("p1"))?.toProps().publishedAt;
    expect(firstPublishedAt).not.toBeNull();

    // Unpublish (e.g. to fix a typo) and publish again — publishedAt must not move.
    const afterUnpublish = (await products.findById("p1"))!.withUnpublished();
    await products.save(afterUnpublish);
    await publish.execute({ productId: "p1", actorId: "staff-1" });

    expect((await products.findById("p1"))?.toProps().publishedAt).toEqual(firstPublishedAt);
  });
});
