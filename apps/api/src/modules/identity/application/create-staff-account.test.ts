import { describe, expect, it } from "bun:test";
import { ConflictDomainError } from "../../shared/domain/domain-error";
import { CreateStaffAccount } from "./create-staff-account";
import { FakeAuditLogRepository, FakePasswordHasher, FakeStaffAccountRepository, buildStaffAccount } from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const auditLog = new FakeAuditLogRepository();
  const useCase = new CreateStaffAccount(staffAccounts, new FakePasswordHasher(), auditLog);
  return { staffAccounts, auditLog, useCase };
}

describe("CreateStaffAccount", () => {
  // specs/staff-management.md Test case 1.
  it("creates an active account with no TOTP enrolled and audit logs the creation", async () => {
    const { useCase, staffAccounts, auditLog } = setup();

    const account = await useCase.execute({
      email: "newhire@queensexport.example",
      phone: null,
      role: "order_desk",
      temporaryPassword: "a-temporary-password",
      actorId: "owner-1",
    });

    expect(account.active).toBe(true);
    expect(account.totpEnabled).toBe(false);
    expect(account.role).toBe("order_desk");
    expect(await staffAccounts.findById(account.id)).not.toBeNull();

    const entry = auditLog.entries.at(-1);
    expect(entry?.action).toBe("staff.account_created");
    expect(entry?.after).toEqual({ email: account.email, phone: account.phone, role: "order_desk", active: true });
    expect(JSON.stringify(entry)).not.toContain("temporary-password");
  });

  // specs/staff-management.md Test case 9.
  it("rejects creation with an email that's already in use", async () => {
    const { useCase, staffAccounts } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "existing", email: "dup@queensexport.example" }));

    await expect(
      useCase.execute({
        email: "dup@queensexport.example",
        phone: null,
        role: "order_desk",
        temporaryPassword: "a-temporary-password",
        actorId: "owner-1",
      })
    ).rejects.toThrow(ConflictDomainError);
  });
});
