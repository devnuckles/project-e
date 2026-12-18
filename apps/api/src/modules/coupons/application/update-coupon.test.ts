import { describe, expect, it } from "bun:test";
import { FakeAuditLogRepository, FakeCategoryRepository, FakeProductRepository } from "../../catalog/application/testing/fakes";
import { ConflictDomainError, NotFoundDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import { FakeCouponRepository, buildCoupon } from "./testing/fakes";
import { CreateCoupon } from "./create-coupon";
import { UpdateCoupon } from "./update-coupon";

describe("UpdateCoupon", () => {
  function setup() {
    const coupons = new FakeCouponRepository();
    const categories = new FakeCategoryRepository([{ id: "cat-1", slug: "dresses", nameBn: "ড্রেস", nameEn: "Dresses" }]);
    const products = new FakeProductRepository();
    const auditLog = new FakeAuditLogRepository();
    const createCoupon = new CreateCoupon(coupons, categories, products, auditLog);
    const updateCoupon = new UpdateCoupon(coupons, categories, products, auditLog);
    return { coupons, categories, products, auditLog, createCoupon, updateCoupon };
  }

  it("specs/coupons.md #2: can deactivate a coupon (the only 'delete' — active=false)", async () => {
    const { coupons, updateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10", active: true }));

    const updated = await updateCoupon.execute({ id: "c1", active: false, actorId: "staff-1" });
    expect(updated.active).toBe(false);
  });

  it("specs/coupons.md #8: deactivating/editing never touches an already-placed order's own frozen discount (out of this use case's scope — it only ever writes the coupon row)", async () => {
    const { coupons, updateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10", value: 10 }));

    await updateCoupon.execute({ id: "c1", value: 20, actorId: "staff-1" });
    const reloaded = await coupons.findById("c1");
    expect(reloaded?.value).toBe(20);
    // (An order's own stored discountPoisha lives on the orders table, untouched by this call — see Order entity.)
  });

  it("404s on an unknown coupon id", async () => {
    const { updateCoupon } = setup();
    await expect(updateCoupon.execute({ id: "missing", active: false, actorId: "staff-1" })).rejects.toThrow(
      NotFoundDomainError
    );
  });

  it("rejects renaming to a code already used by another coupon", async () => {
    const { coupons, updateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10" }));
    coupons.seed(buildCoupon({ id: "c2", code: "SAVE20" }));

    await expect(updateCoupon.execute({ id: "c2", code: "save10", actorId: "staff-1" })).rejects.toThrow(
      ConflictDomainError
    );
  });

  it("allows keeping the same code unchanged", async () => {
    const { coupons, updateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10" }));
    const updated = await updateCoupon.execute({ id: "c1", code: "save10", value: 15, actorId: "staff-1" });
    expect(updated.code).toBe("SAVE10");
    expect(updated.value).toBe(15);
  });

  it("re-validates scope_ids when scope changes", async () => {
    const { coupons, updateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10", scope: "all", scopeIds: [] }));

    await expect(
      updateCoupon.execute({ id: "c1", scope: "category", scopeIds: ["does-not-exist"], actorId: "staff-1" })
    ).rejects.toThrow(ValidationDomainError);
  });

  it("accepts a valid category scope change", async () => {
    const { coupons, updateCoupon } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10", scope: "all", scopeIds: [] }));

    const updated = await updateCoupon.execute({
      id: "c1",
      scope: "category",
      scopeIds: ["cat-1"],
      actorId: "staff-1",
    });
    expect(updated.scope).toBe("category");
    expect(updated.scopeIds).toEqual(["cat-1"]);
  });

  it("records an audit log entry on update", async () => {
    const { coupons, updateCoupon, auditLog } = setup();
    coupons.seed(buildCoupon({ id: "c1", code: "SAVE10" }));
    await updateCoupon.execute({ id: "c1", active: false, actorId: "staff-1" });
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]?.action).toBe("coupon.updated");
  });
});
