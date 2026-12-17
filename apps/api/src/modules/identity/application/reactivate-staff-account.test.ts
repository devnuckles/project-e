import { describe, expect, it } from "bun:test";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { ReactivateStaffAccount } from "./reactivate-staff-account";
import { FakeAuditLogRepository, FakeStaffAccountRepository, buildStaffAccount } from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const auditLog = new FakeAuditLogRepository();
  const useCase = new ReactivateStaffAccount(staffAccounts, auditLog);
  return { staffAccounts, auditLog, useCase };
}

describe("ReactivateStaffAccount", () => {
  // specs/staff-management.md #5: no token_version bump, role/TOTP untouched.
  it("sets active=true without bumping token_version", async () => {
    const { staffAccounts, auditLog, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", active: false, tokenVersion: 7, role: "manager" }));

    const updated = await useCase.execute({ staffAccountId: "staff-1", actorId: "owner-1" });

    expect(updated.active).toBe(true);
    expect(updated.tokenVersion).toBe(7);
    expect(updated.role).toBe("manager");
    const entry = auditLog.entries.at(-1);
    expect(entry?.action).toBe("staff.reactivated");
    expect(entry?.before).toEqual({ active: false });
    expect(entry?.after).toEqual({ active: true });
  });

  it("rejects a nonexistent id with a not-found error", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ staffAccountId: "ghost", actorId: "owner-1" })).rejects.toThrow(
      NotFoundDomainError
    );
  });
});
