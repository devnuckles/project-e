import { describe, expect, it } from "bun:test";
import { ListCourierDistrictDefaults } from "./list-courier-district-defaults";
import { SetCourierDistrictDefault } from "./set-courier-district-default";
import { FakeAuditLogRepository, FakeCourierDistrictDefaultRepository } from "./testing/fakes";

describe("SetCourierDistrictDefault / ListCourierDistrictDefaults", () => {
  it("sets and lists a district's default courier, audit-logged", async () => {
    const districtDefaults = new FakeCourierDistrictDefaultRepository();
    const auditLog = new FakeAuditLogRepository();
    const set = new SetCourierDistrictDefault(districtDefaults, auditLog);
    const list = new ListCourierDistrictDefaults(districtDefaults);

    await set.execute({ district: "Dhaka", courier: "pathao", actorId: "owner-1" });
    const all = await list.execute();

    expect(all).toEqual([expect.objectContaining({ district: "Dhaka", courier: "pathao" })]);
    expect(auditLog.entries[0]?.action).toBe("courier.district_default_set");
  });

  it("re-setting a district's default records the previous value as before", async () => {
    const districtDefaults = new FakeCourierDistrictDefaultRepository();
    const auditLog = new FakeAuditLogRepository();
    const set = new SetCourierDistrictDefault(districtDefaults, auditLog);

    await set.execute({ district: "Dhaka", courier: "pathao", actorId: "owner-1" });
    await set.execute({ district: "Dhaka", courier: "steadfast", actorId: "owner-1" });

    expect(auditLog.entries[1]?.before).toEqual({ courier: "pathao" });
    expect(auditLog.entries[1]?.after).toEqual({ courier: "steadfast" });
  });
});
