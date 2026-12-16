import { describe, expect, it } from "bun:test";
import { RunScheduledPublishJob } from "./run-scheduled-publish-job";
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

const due = new Date("2026-02-01T00:00:00Z");
const before = new Date("2026-01-31T00:00:00Z");

function setup() {
  const products = new FakeProductRepository();
  const variants = new FakeProductVariantRepository();
  const images = new FakeProductImageRepository();
  const brandNameGuard = new FakeBrandNameGuard();
  const auditLog = new FakeAuditLogRepository();
  const job = new RunScheduledPublishJob(products, variants, images, brandNameGuard, auditLog);
  return { products, variants, images, auditLog, job };
}

describe("RunScheduledPublishJob", () => {
  it("publishes a fully-ready scheduled product and stays draft for one missing an image (test case 4)", async () => {
    const { products, variants, images, job } = setup();

    products.seed(buildProduct({ id: "ready", status: "scheduled", scheduledPublishAt: before }));
    variants.seed(buildVariant({ id: "v-ready", productId: "ready" }));
    images.seed(buildImage({ id: "i-ready", productId: "ready" }));

    products.seed(buildProduct({ id: "broken", status: "scheduled", scheduledPublishAt: before }));
    variants.seed(buildVariant({ id: "v-broken", productId: "broken" }));
    // no image seeded for "broken" — the #3 gate now fails.

    const results = await job.execute(due);

    expect((await products.findById("ready"))?.status).toBe("published");
    expect((await products.findById("broken"))?.status).toBe("draft");
    expect((await products.findById("broken"))?.scheduledPublishAt).toBeNull();

    const brokenResult = results.find((r) => r.productId === "broken");
    expect(brokenResult?.published).toBe(false);
    expect(brokenResult?.reasons).toContain("at least one image is required");
  });

  it("ignores products not yet due", async () => {
    const { products, job } = setup();
    products.seed(buildProduct({ id: "future", status: "scheduled", scheduledPublishAt: new Date("2026-03-01T00:00:00Z") }));

    const results = await job.execute(due);

    expect(results).toHaveLength(0);
    expect((await products.findById("future"))?.status).toBe("scheduled");
  });
});
