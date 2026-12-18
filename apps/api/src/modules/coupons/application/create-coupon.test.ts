import { describe, expect, it } from "bun:test";
import {
  FakeAuditLogRepository,
  FakeCategoryRepository,
  FakeProductRepository,
  buildProduct,
} from "../../catalog/application/testing/fakes";
import { ConflictDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import { FakeCouponRepository } from "./testing/fakes";
import { CreateCoupon } from "./create-coupon";

describe("CreateCoupon", () => {
  function setup() {
    const coupons = new FakeCouponRepository();
    const categories = new FakeCategoryRepository([{ id: "cat-1", slug: "dresses", nameBn: "ড্রেস", nameEn: "Dresses" }]);
    const products = new FakeProductRepository();
    products.seed(buildProduct({ id: "prod-1" }));
    const auditLog = new FakeAuditLogRepository();
    const createCoupon = new CreateCoupon(coupons, categories, products, auditLog);
    return { coupons, categories, products, auditLog, createCoupon };
  }

  it("creates a coupon with just code/type/value — everything else defaults to no restriction", async () => {
    const { createCoupon, coupons } = setup();
    const coupon = await createCoupon.execute({ code: "save10", type: "percent", value: 10, actorId: "staff-1" });

    expect(coupon.code).toBe("SAVE10");
    expect(coupon.minOrderPoisha).toBeNull();
    expect(coupon.maxUsesTotal).toBeNull();
    expect(coupon.scope).toBe("all");
    expect(coupon.active).toBe(true);
    expect(await coupons.findByCode("SAVE10")).not.toBeNull();
  });

  it("rejects a duplicate code (case-insensitive)", async () => {
    const { createCoupon } = setup();
    await createCoupon.execute({ code: "SAVE10", type: "percent", value: 10, actorId: "staff-1" });

    await expect(
      createCoupon.execute({ code: "save10", type: "fixed", value: 5000, actorId: "staff-1" })
    ).rejects.toThrow(ConflictDomainError);
  });

  it("rejects a percent value outside 1-100", async () => {
    const { createCoupon } = setup();
    await expect(
      createCoupon.execute({ code: "BAD", type: "percent", value: 150, actorId: "staff-1" })
    ).rejects.toThrow(ValidationDomainError);
  });

  it("rejects a non-positive fixed value", async () => {
    const { createCoupon } = setup();
    await expect(
      createCoupon.execute({ code: "BAD", type: "fixed", value: 0, actorId: "staff-1" })
    ).rejects.toThrow(ValidationDomainError);
  });

  it("validates scope_ids are real, existing category ids", async () => {
    const { createCoupon } = setup();
    await expect(
      createCoupon.execute({
        code: "CATX",
        type: "percent",
        value: 10,
        scope: "category",
        scopeIds: ["does-not-exist"],
        actorId: "staff-1",
      })
    ).rejects.toThrow(ValidationDomainError);
  });

  it("accepts a real category id for scope=category", async () => {
    const { createCoupon } = setup();
    const coupon = await createCoupon.execute({
      code: "CATOK",
      type: "percent",
      value: 10,
      scope: "category",
      scopeIds: ["cat-1"],
      actorId: "staff-1",
    });
    expect(coupon.scopeIds).toEqual(["cat-1"]);
  });

  it("validates scope_ids are real, existing product ids for scope=product", async () => {
    const { createCoupon } = setup();
    const coupon = await createCoupon.execute({
      code: "PRODOK",
      type: "percent",
      value: 10,
      scope: "product",
      scopeIds: ["prod-1"],
      actorId: "staff-1",
    });
    expect(coupon.scopeIds).toEqual(["prod-1"]);
  });

  it("records an audit log entry on create", async () => {
    const { createCoupon, auditLog } = setup();
    await createCoupon.execute({ code: "SAVE10", type: "percent", value: 10, actorId: "staff-1" });
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]?.action).toBe("coupon.created");
  });
});
