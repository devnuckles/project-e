import { describe, expect, it } from "bun:test";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { ChangeStaffRole } from "./change-staff-role";
import { FakeAuditLogRepository, FakeStaffAccountRepository, buildStaffAccount } from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const auditLog = new FakeAuditLogRepository();
  const useCase = new ChangeStaffRole(staffAccounts, auditLog);
  return { staffAccounts, auditLog, useCase };
}

describe("ChangeStaffRole", () => {
  // specs/staff-management.md Test case 2 (role change + token_version bump).
  it("changes the role and atomically bumps token_version, audit logging old/new role", async () => {
    const { staffAccounts, auditLog, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", tokenVersion: 5 }));

    const updated = await useCase.execute({ staffAccountId: "staff-1", newRole: "manager", actorId: "owner-1" });

    expect(updated.role).toBe("manager");
    expect(updated.tokenVersion).toBe(6);
    const entry = auditLog.entries.at(-1);
    expect(entry?.action).toBe("staff.role_changed");
    expect(entry?.before).toEqual({ role: "order_desk" });
    expect(entry?.after).toEqual({ role: "manager" });
  });

  it("rejects a nonexistent id with a not-found error", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ staffAccountId: "ghost", newRole: "manager", actorId: "owner-1" })).rejects.toThrow(
      NotFoundDomainError
    );
  });

  // specs/staff-management.md #8: a deactivated account looks exactly like a nonexistent one.
  it("rejects a role change on a deactivated account with the same not-found error as a nonexistent id", async () => {
    const { staffAccounts, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", active: false }));

    await expect(
      useCase.execute({ staffAccountId: "staff-1", newRole: "manager", actorId: "owner-1" })
    ).rejects.toThrow(NotFoundDomainError);
  });
});
