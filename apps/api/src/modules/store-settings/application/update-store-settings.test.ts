import { describe, expect, it } from "bun:test";
import { GetStoreSettings } from "./get-store-settings";
import { UpdateStoreSettings } from "./update-store-settings";
import { FakeAuditLogRepository, FakeStoreSettingsRepository } from "./testing/fakes";

describe("GetStoreSettings", () => {
  it("returns all-defaults before anything is ever saved", async () => {
    const useCase = new GetStoreSettings(new FakeStoreSettingsRepository());
    const result = await useCase.execute();
    expect(result.storeName).toBe("");
    expect(result.logoUrl).toBeNull();
    expect(result.updatedAt).toBeNull();
  });
});

describe("UpdateStoreSettings", () => {
  it("partially updates only the given fields and audit logs before/after of those fields", async () => {
    const repository = new FakeStoreSettingsRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new UpdateStoreSettings(repository, auditLog);

    await useCase.execute({ patch: { storeName: "Queen's Export", contactPhone: "+8801000000000" }, actorId: "staff-1" });
    const afterFirst = await repository.get();
    expect(afterFirst?.storeName).toBe("Queen's Export");
    expect(afterFirst?.contactPhone).toBe("+8801000000000");

    await useCase.execute({ patch: { contactEmail: "hello@queensexport.example" }, actorId: "staff-2" });
    const afterSecond = await repository.get();
    // storeName/contactPhone untouched by the second, narrower patch.
    expect(afterSecond?.storeName).toBe("Queen's Export");
    expect(afterSecond?.contactPhone).toBe("+8801000000000");
    expect(afterSecond?.contactEmail).toBe("hello@queensexport.example");

    expect(auditLog.entries).toHaveLength(2);
    expect(auditLog.entries[1]).toEqual({
      actorType: "staff",
      actorId: "staff-2",
      action: "store_settings.updated",
      entityType: "store_settings",
      entityId: "singleton",
      before: { contactEmail: null },
      after: { contactEmail: "hello@queensexport.example" },
    });
  });
});
