import { describe, expect, it } from "bun:test";
import { RemoveBlocklistedPhone } from "./remove-blocklisted-phone";
import { FakeAuditLogRepository } from "../../identity/application/testing/fakes";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { FakeBlocklistedPhoneRepository, buildBlocklistedPhone } from "./testing/fakes";

function setup() {
  const blocklist = new FakeBlocklistedPhoneRepository();
  const auditLog = new FakeAuditLogRepository();
  const useCase = new RemoveBlocklistedPhone(blocklist, auditLog);
  return { blocklist, auditLog, useCase };
}

describe("RemoveBlocklistedPhone", () => {
  it("removes an existing entry and audit logs it", async () => {
    const { useCase, blocklist, auditLog } = setup();
    blocklist.seed(buildBlocklistedPhone({ phone: "+8801812345678" }));

    await useCase.execute({ phone: "01812345678", actorId: "owner-1" });

    expect(await blocklist.isBlocked("+8801812345678")).toBe(false);
    expect(auditLog.entries.at(-1)?.action).toBe("customer.phone_unblocked");
  });

  it("throws NotFoundDomainError for a phone that isn't blocklisted", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ phone: "01812345678", actorId: "owner-1" })).rejects.toThrow(NotFoundDomainError);
  });
});
