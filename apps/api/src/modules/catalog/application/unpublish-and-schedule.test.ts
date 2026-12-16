import { describe, expect, it } from "bun:test";
import { UnpublishProduct } from "./unpublish-product";
import { SchedulePublish } from "./schedule-publish";
import { FakeAuditLogRepository, FakeProductRepository, buildProduct } from "./testing/fakes";

describe("UnpublishProduct", () => {
  it("drops a published product back to draft and audit-logs it (the slug-edit escape hatch, #9)", async () => {
    const products = new FakeProductRepository();
    const auditLog = new FakeAuditLogRepository();
    products.seed(buildProduct({ id: "p1", status: "published" }));
    const unpublish = new UnpublishProduct(products, auditLog);

    await unpublish.execute({ productId: "p1", actorId: "staff-1" });

    expect((await products.findById("p1"))?.status).toBe("draft");
    expect(auditLog.entries[0]?.action).toBe("catalog.product_unpublished");
  });
});

describe("SchedulePublish", () => {
  it("moves a product to scheduled with the given date", async () => {
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "p1", status: "draft" }));
    const schedule = new SchedulePublish(products);
    const at = new Date("2026-03-01T00:00:00Z");

    await schedule.execute({ productId: "p1", scheduledPublishAt: at });

    const product = await products.findById("p1");
    expect(product?.status).toBe("scheduled");
    expect(product?.scheduledPublishAt).toEqual(at);
  });
});
