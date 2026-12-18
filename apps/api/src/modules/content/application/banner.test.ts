import { describe, expect, it } from "bun:test";
import { CreateBanner } from "./create-banner";
import { DeleteBanner } from "./delete-banner";
import { ListActiveBanners } from "./list-active-banners";
import { ListBannersForAdmin } from "./list-banners-for-admin";
import { ReorderBanners } from "./reorder-banners";
import { UpdateBanner } from "./update-banner";
import { FakeAuditLogRepository, FakeBannerRepository, buildBanner } from "./testing/fakes";

function setup() {
  const banners = new FakeBannerRepository();
  const auditLog = new FakeAuditLogRepository();
  return {
    banners,
    auditLog,
    createBanner: new CreateBanner(banners, auditLog),
    updateBanner: new UpdateBanner(banners, auditLog),
    deleteBanner: new DeleteBanner(banners, auditLog),
    reorderBanners: new ReorderBanners(banners, auditLog),
    listActive: new ListActiveBanners(banners),
    listAdmin: new ListBannersForAdmin(banners),
  };
}

describe("CreateBanner", () => {
  it("creates a banner and audit logs it", async () => {
    const { createBanner, banners, auditLog } = setup();
    const banner = await createBanner.execute({
      mediaUrl: "https://example.test/b.jpg",
      headline: "Eid drop",
      linkTarget: "/products?category=jeans",
      actorId: "staff-1",
    });

    expect(await banners.findById(banner.id)).not.toBeNull();
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]?.action).toBe("content.banner_created");
  });
});

describe("ListActiveBanners (specs/merchandising.md #7)", () => {
  it("excludes an inactive banner even within its schedule window", async () => {
    const { banners, listActive } = setup();
    banners.seed(buildBanner({ id: "b1", active: false }));
    expect(await listActive.execute()).toHaveLength(0);
  });

  it("excludes a banner whose starts_at is in the future", async () => {
    const { banners, listActive } = setup();
    const future = new Date(Date.now() + 1000 * 60 * 60 * 24);
    banners.seed(buildBanner({ id: "b1", startsAt: future }));
    expect(await listActive.execute()).toHaveLength(0);
  });

  it("excludes a banner whose ends_at is in the past", async () => {
    const { banners, listActive } = setup();
    const past = new Date(Date.now() - 1000 * 60 * 60 * 24);
    banners.seed(buildBanner({ id: "b1", endsAt: past }));
    expect(await listActive.execute()).toHaveLength(0);
  });

  it("includes an active banner with no schedule bounds, and one whose window is currently open", async () => {
    const { banners, listActive } = setup();
    banners.seed(buildBanner({ id: "b1", sortOrder: 1 }));
    banners.seed(
      buildBanner({
        id: "b2",
        sortOrder: 0,
        startsAt: new Date(Date.now() - 1000),
        endsAt: new Date(Date.now() + 1000 * 60 * 60),
      })
    );
    const result = await listActive.execute();
    expect(result.map((b) => b.id)).toEqual(["b2", "b1"]);
  });

  it("excludes a banner with a mis-scheduled window (starts_at after ends_at)", async () => {
    const { banners, listActive } = setup();
    banners.seed(
      buildBanner({
        id: "b1",
        startsAt: new Date(Date.now() + 1000 * 60 * 60),
        endsAt: new Date(Date.now() - 1000 * 60 * 60),
      })
    );
    expect(await listActive.execute()).toHaveLength(0);
  });
});

describe("ReorderBanners", () => {
  it("applies new sort_order and skips an id that no longer exists", async () => {
    const { banners, reorderBanners, listAdmin } = setup();
    banners.seed(buildBanner({ id: "b1", sortOrder: 0 }));
    banners.seed(buildBanner({ id: "b2", sortOrder: 1 }));

    await reorderBanners.execute({ orderedBannerIds: ["b2", "missing", "b1"], actorId: "staff-1" });

    const result = await listAdmin.execute();
    expect(result.map((b) => b.id)).toEqual(["b2", "b1"]);
  });
});

describe("UpdateBanner / DeleteBanner", () => {
  it("updates fields and audit logs before/after", async () => {
    const { banners, updateBanner, auditLog } = setup();
    banners.seed(buildBanner({ id: "b1", headline: "Old" }));

    await updateBanner.execute({ bannerId: "b1", headline: "New", actorId: "staff-1" });

    expect((await banners.findById("b1"))?.toProps().headline).toBe("New");
    expect(auditLog.entries.at(-1)?.action).toBe("content.banner_updated");
  });

  it("deletes a banner and audit logs it", async () => {
    const { banners, deleteBanner, auditLog } = setup();
    banners.seed(buildBanner({ id: "b1" }));

    await deleteBanner.execute({ bannerId: "b1", actorId: "staff-1" });

    expect(await banners.findById("b1")).toBeNull();
    expect(auditLog.entries.at(-1)?.action).toBe("content.banner_deleted");
  });
});
