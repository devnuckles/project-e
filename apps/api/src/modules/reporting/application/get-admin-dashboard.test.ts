import { describe, expect, test } from "bun:test";
import { GetAdminDashboard } from "./get-admin-dashboard";
import type { ReportingConfig } from "./reporting-config";
import { FakeReportingRepository } from "./testing/fakes";

const CONFIG: ReportingConfig = { lowStockThreshold: 5 };

function build(repo = new FakeReportingRepository()) {
  return { useCase: new GetAdminDashboard(repo, CONFIG), repo };
}

describe("GetAdminDashboard", () => {
  test("assembles all five fields from the repository", async () => {
    const { useCase, repo } = build();
    repo.todayStats = { orderCount: 3, revenuePoisha: 450_000 };
    repo.statusCounts.set("pending_confirmation", 2);
    repo.statusCounts.set("packed", 1);
    repo.codDue = { orderCount: 4, amountPoisha: 120_000 };
    repo.lowStock = [
      {
        variantId: "v1",
        productId: "p1",
        sku: "SKU-1",
        size: "M",
        colour: "Black",
        productTitleEn: "Test product",
        productTitleBn: null,
        available: 2,
      },
    ];

    const result = await useCase.execute({ now: new Date("2026-12-18T10:00:00.000Z") });

    expect(result.todayOrderCount).toBe(3);
    expect(result.todayRevenuePoisha).toBe(450_000);
    expect(result.pendingConfirmationCount).toBe(2);
    expect(result.readyToDispatchCount).toBe(1);
    expect(result.codDueFromCouriers).toEqual({ orderCount: 4, amountPoisha: 120_000 });
    expect(result.lowStockVariants).toHaveLength(1);
  });

  test("passes the Dhaka midnight boundary for 'today', not raw UTC midnight", async () => {
    const { useCase, repo } = build();
    // 2026-12-18T23:00:00 Dhaka = 2026-12-18T17:00:00Z.
    await useCase.execute({ now: new Date("2026-12-18T17:00:00.000Z") });
    expect(repo.lastCreatedBetween?.start.toISOString()).toBe("2026-12-17T18:00:00.000Z");
    expect(repo.lastCreatedBetween?.end.toISOString()).toBe("2026-12-18T18:00:00.000Z");
  });

  test("passes the configured low-stock threshold through unchanged", async () => {
    const { useCase, repo } = build();
    await useCase.execute({ now: new Date() });
    expect(repo.lastLowStockThreshold).toBe(5);
  });

  test("zero orders today is not an error", async () => {
    const { useCase } = build();
    const result = await useCase.execute({ now: new Date() });
    expect(result.todayOrderCount).toBe(0);
    expect(result.todayRevenuePoisha).toBe(0);
  });
});
