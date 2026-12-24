import { describe, expect, it } from "bun:test";
import { AddBlocklistedPhone } from "./add-blocklisted-phone";
import { FakeAuditLogRepository } from "../../identity/application/testing/fakes";
import { ConflictDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import { FakeBlocklistedPhoneRepository, buildBlocklistedPhone } from "./testing/fakes";

function setup() {
  const blocklist = new FakeBlocklistedPhoneRepository();
  const auditLog = new FakeAuditLogRepository();
  const useCase = new AddBlocklistedPhone(blocklist, auditLog);
  return { blocklist, auditLog, useCase };
}

describe("AddBlocklistedPhone", () => {
  it("normalizes the phone, stores the entry, and audit logs it", async () => {
    const { useCase, blocklist, auditLog } = setup();
    const entry = await useCase.execute({ phone: "01812345678", reason: "Refused 3 COD parcels", actorId: "owner-1" });

    expect(entry.phone).toBe("+8801812345678");
    expect(await blocklist.isBlocked("+8801812345678")).toBe(true);
    expect(auditLog.entries.at(-1)?.action).toBe("customer.phone_blocklisted");
  });

  it("rejects a blank reason", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ phone: "01812345678", reason: "   ", actorId: "owner-1" })).rejects.toThrow(
      ValidationDomainError
    );
  });

  it("rejects an invalid phone number", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ phone: "not-a-phone", reason: "spam", actorId: "owner-1" })).rejects.toThrow(
      ValidationDomainError
    );
  });

  it("rejects a phone that's already blocklisted", async () => {
    const { useCase, blocklist } = setup();
    blocklist.seed(buildBlocklistedPhone({ phone: "+8801812345678" }));
    await expect(
      useCase.execute({ phone: "+8801812345678", reason: "again", actorId: "owner-1" })
    ).rejects.toThrow(ConflictDomainError);
  });
});
