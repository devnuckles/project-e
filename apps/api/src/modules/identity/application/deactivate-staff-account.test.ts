import { describe, expect, it } from "bun:test";
import { NotFoundDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import { DeactivateStaffAccount } from "./deactivate-staff-account";
import { FakeAuditLogRepository, FakeStaffAccountRepository, buildStaffAccount } from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const auditLog = new FakeAuditLogRepository();
  const useCase = new DeactivateStaffAccount(staffAccounts, auditLog);
  return { staffAccounts, auditLog, useCase };
}

describe("DeactivateStaffAccount", () => {
  // specs/staff-management.md Test case 3 (deactivate bumps token_version so a live refresh token dies next use).
  it("sets active=false and bumps token_version, audit logging the flip", async () => {
    const { staffAccounts, auditLog, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", tokenVersion: 3 }));

    const updated = await useCase.execute({ staffAccountId: "staff-1", actorId: "owner-1" });

    expect(updated.active).toBe(false);
    expect(updated.tokenVersion).toBe(4);
    const entry = auditLog.entries.at(-1);
    expect(entry?.action).toBe("staff.deactivated");
    expect(entry?.before).toEqual({ active: true });
    expect(entry?.after).toEqual({ active: false });
  });

  // specs/staff-management.md Test case 4.
  it("rejects an Owner trying to deactivate their own account, leaving it active", async () => {
    const { staffAccounts, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner" }));

    await expect(useCase.execute({ staffAccountId: "owner-1", actorId: "owner-1" })).rejects.toThrow(
      ValidationDomainError
    );
    expect((await staffAccounts.findById("owner-1"))?.active).toBe(true);
  });

  it("rejects a nonexistent id with a not-found error", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ staffAccountId: "ghost", actorId: "owner-1" })).rejects.toThrow(
      NotFoundDomainError
    );
  });
});
