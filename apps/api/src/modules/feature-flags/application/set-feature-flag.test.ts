import { describe, expect, it } from "bun:test";
import type { FeatureFlagDefinition } from "../domain/feature-flag-registry";
import { FakeAuditLogRepository, FakeFeatureFlagRepository } from "./testing/fakes";
import { SetFeatureFlag } from "./set-feature-flag";

const TEST_REGISTRY: readonly FeatureFlagDefinition[] = [
  {
    key: "courier.steadfast",
    label: "Steadfast courier",
    description: "Use Steadfast for delivery booking.",
    defaultEnabled: false,
  },
];

describe("SetFeatureFlag", () => {
  it("rejects a key that isn't in the registry (specs/feature-flags.md #3)", async () => {
    const repository = new FakeFeatureFlagRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new SetFeatureFlag(repository, TEST_REGISTRY, auditLog);

    await expect(
      useCase.execute({ key: "courier.unknown", enabled: true, actorId: "staff-1" })
    ).rejects.toThrow('Unknown feature flag: "courier.unknown".');

    expect(await repository.findByKey("courier.unknown")).toBeNull();
    expect(auditLog.entries).toEqual([]);
  });

  it("stores the override and audit-logs the toggle", async () => {
    const repository = new FakeFeatureFlagRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new SetFeatureFlag(repository, TEST_REGISTRY, auditLog);

    await useCase.execute({ key: "courier.steadfast", enabled: true, actorId: "staff-1" });

    const stored = await repository.findByKey("courier.steadfast");
    expect(stored?.enabled).toBe(true);
    expect(stored?.toProps().updatedBy).toBe("staff-1");

    expect(auditLog.entries).toEqual([
      {
        actorType: "staff",
        actorId: "staff-1",
        action: "feature_flags.set",
        entityType: "feature_flag",
        entityId: "courier.steadfast",
        before: { enabled: false },
        after: { enabled: true },
      },
    ]);
  });

  it("logs the previous override's value, not the registry default, when toggling again", async () => {
    const repository = new FakeFeatureFlagRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new SetFeatureFlag(repository, TEST_REGISTRY, auditLog);

    await useCase.execute({ key: "courier.steadfast", enabled: true, actorId: "staff-1" });
    await useCase.execute({ key: "courier.steadfast", enabled: false, actorId: "staff-2" });

    expect(auditLog.entries[1]).toEqual({
      actorType: "staff",
      actorId: "staff-2",
      action: "feature_flags.set",
      entityType: "feature_flag",
      entityId: "courier.steadfast",
      before: { enabled: true },
      after: { enabled: false },
    });
  });
});
