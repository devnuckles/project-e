import { describe, expect, it } from "bun:test";
import { GetHomeLayout } from "./get-home-layout";
import { UpdateHomeLayout } from "./update-home-layout";
import { FakeAuditLogRepository, FakeHomeLayoutRepository } from "./testing/fakes";
import { HOME_SECTION_KEYS } from "../domain/home-section-registry";

function setup() {
  const repository = new FakeHomeLayoutRepository();
  const auditLog = new FakeAuditLogRepository();
  return {
    repository,
    auditLog,
    getHomeLayout: new GetHomeLayout(repository),
    updateHomeLayout: new UpdateHomeLayout(repository, auditLog),
  };
}

const defaultOrderEnabled = () => HOME_SECTION_KEYS.map((key) => ({ key, enabled: true }));

describe("GetHomeLayout", () => {
  it("returns the full registry, default order, all enabled, before anything is ever saved", async () => {
    const { getHomeLayout } = setup();
    const result = await getHomeLayout.execute();

    expect(result.sections.map((s) => s.key)).toEqual([...HOME_SECTION_KEYS]);
    expect(result.sections.every((s) => s.enabled)).toBe(true);
    expect(result.updatedAt).toBeNull();
  });
});

describe("UpdateHomeLayout", () => {
  it("saves a full valid reordering and is reflected on the next GetHomeLayout; audit logs the full before/after", async () => {
    const { getHomeLayout, updateHomeLayout, auditLog } = setup();

    const reordered = [...defaultOrderEnabled()].reverse();
    reordered[0] = { ...reordered[0]!, enabled: false };

    await updateHomeLayout.execute({ sections: reordered, actorId: "staff-1" });
    const after = await getHomeLayout.execute();

    expect(after.sections).toEqual(reordered);
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]).toMatchObject({
      actorType: "staff",
      actorId: "staff-1",
      action: "content.home_layout_updated",
      entityType: "home_layout_settings",
      entityId: "singleton",
    });
    expect(auditLog.entries[0]?.before).toEqual({ sections: defaultOrderEnabled() });
    expect(auditLog.entries[0]?.after).toEqual({ sections: reordered });
  });

  it("rejects a body missing a registry key, writes nothing", async () => {
    const { updateHomeLayout, repository, auditLog } = setup();
    const missingOne = defaultOrderEnabled().slice(0, -1);

    await expect(updateHomeLayout.execute({ sections: missingOne, actorId: "staff-1" })).rejects.toThrow();
    expect(await repository.get()).toBeNull();
    expect(auditLog.entries).toHaveLength(0);
  });

  it("rejects a body naming an unknown key, writes nothing", async () => {
    const { updateHomeLayout, repository, auditLog } = setup();
    const withUnknown = [...defaultOrderEnabled(), { key: "not_a_real_section", enabled: true }];

    await expect(updateHomeLayout.execute({ sections: withUnknown, actorId: "staff-1" })).rejects.toThrow();
    expect(await repository.get()).toBeNull();
    expect(auditLog.entries).toHaveLength(0);
  });

  it("rejects a body with a duplicated key, writes nothing", async () => {
    const { updateHomeLayout, repository, auditLog } = setup();
    const duplicated = [...defaultOrderEnabled(), { key: HOME_SECTION_KEYS[0]!, enabled: true }];

    await expect(updateHomeLayout.execute({ sections: duplicated, actorId: "staff-1" })).rejects.toThrow();
    expect(await repository.get()).toBeNull();
    expect(auditLog.entries).toHaveLength(0);
  });
});
