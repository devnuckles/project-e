import { describe, expect, it } from "bun:test";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { ForceTotpReset } from "./force-totp-reset";
import { FakeAuditLogRepository, FakeStaffAccountRepository, buildStaffAccount } from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const auditLog = new FakeAuditLogRepository();
  const useCase = new ForceTotpReset(staffAccounts, auditLog);
  return { staffAccounts, auditLog, useCase };
}

describe("ForceTotpReset", () => {
  // specs/staff-management.md Test case 7.
  it("clears TOTP enrollment and bumps token_version, same state as a never-enrolled account", async () => {
    const { staffAccounts, auditLog, useCase } = setup();
    staffAccounts.seed(
      buildStaffAccount({
        id: "staff-1",
        role: "manager",
        totpEnabled: true,
        totpSecretEncrypted: "secret:staff-1",
        backupCodeHashes: ["hashed:code1"],
        tokenVersion: 2,
      })
    );

    const updated = await useCase.execute({ staffAccountId: "staff-1", actorId: "owner-1" });

    expect(updated.totpEnabled).toBe(false);
    expect(updated.totpSecretEncrypted).toBeNull();
    expect(updated.backupCodeHashes).toEqual([]);
    expect(updated.mustReenrollTotp).toBe(false);
    expect(updated.tokenVersion).toBe(3);

    const entry = auditLog.entries.at(-1);
    expect(entry?.action).toBe("staff.totp_reset_forced");
    expect(entry?.before).toEqual({ totpEnabled: true });
    expect(entry?.after).toEqual({ totpEnabled: false });
    // Never the secret or backup codes themselves, even hashed.
    expect(JSON.stringify(entry)).not.toContain("secret:staff-1");
    expect(JSON.stringify(entry)).not.toContain("hashed:code1");
  });

  it("rejects a nonexistent id with a not-found error", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ staffAccountId: "ghost", actorId: "owner-1" })).rejects.toThrow(
      NotFoundDomainError
    );
  });

  // specs/staff-management.md #8.
  it("rejects a force-totp-reset on a deactivated account with the same not-found error", async () => {
    const { staffAccounts, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", active: false }));

    await expect(useCase.execute({ staffAccountId: "staff-1", actorId: "owner-1" })).rejects.toThrow(
      NotFoundDomainError
    );
  });
});
