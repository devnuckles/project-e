import { describe, expect, it } from "bun:test";
import { GetTrackingSettings } from "./get-tracking-settings";
import { UpdateTrackingSettings } from "./update-tracking-settings";
import { FakeAuditLogRepository, FakeTrackingSettingsRepository } from "./testing/fakes";

describe("GetTrackingSettings", () => {
  it("returns all-defaults (disabled) before anything is ever saved", async () => {
    const useCase = new GetTrackingSettings(new FakeTrackingSettingsRepository());
    const result = await useCase.execute();
    expect(result.trackingEnabled).toBe(false);
    expect(result.metaPixelId).toBeNull();
    expect(result.ga4MeasurementId).toBeNull();
  });
});

describe("UpdateTrackingSettings", () => {
  it("partially updates only the given fields and audit logs before/after of those fields", async () => {
    const repository = new FakeTrackingSettingsRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new UpdateTrackingSettings(repository, auditLog);

    await useCase.execute({ patch: { metaPixelId: "1234567890", trackingEnabled: true }, actorId: "staff-1" });
    const afterFirst = await repository.get();
    expect(afterFirst?.metaPixelId).toBe("1234567890");
    expect(afterFirst?.trackingEnabled).toBe(true);

    await useCase.execute({ patch: { ga4MeasurementId: "G-ABC123" }, actorId: "staff-2" });
    const afterSecond = await repository.get();
    // metaPixelId/trackingEnabled untouched by the second, narrower patch.
    expect(afterSecond?.metaPixelId).toBe("1234567890");
    expect(afterSecond?.trackingEnabled).toBe(true);
    expect(afterSecond?.ga4MeasurementId).toBe("G-ABC123");

    expect(auditLog.entries).toHaveLength(2);
    expect(auditLog.entries[1]).toEqual({
      actorType: "staff",
      actorId: "staff-2",
      action: "tracking_settings.updated",
      entityType: "tracking_settings",
      entityId: "singleton",
      before: { ga4MeasurementId: null },
      after: { ga4MeasurementId: "G-ABC123" },
    });
  });
});
