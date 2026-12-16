import { describe, expect, it } from "bun:test";
import { EnrollTotp } from "./enroll-totp";
import { ConfirmTotpEnrollment } from "./confirm-totp-enrollment";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { InvalidTotpCodeError } from "../domain/identity.errors";
import {
  FakeAuditLogRepository,
  FakePasswordHasher,
  FakeStaffAccountRepository,
  FakeTotpService,
  VALID_TOTP_CODE,
  buildStaffAccount,
} from "./testing/fakes";

describe("EnrollTotp + ConfirmTotpEnrollment", () => {
  it("rejects enrollment for an account that doesn't exist", async () => {
    const enroll = new EnrollTotp(new FakeStaffAccountRepository(), new FakeTotpService(), new FakePasswordHasher());
    await expect(enroll.execute({ staffAccountId: "ghost", accountLabel: "ghost" })).rejects.toThrow(
      NotFoundDomainError
    );
  });

  it("generates 10 unique backup codes and stores only their hashes", async () => {
    const staffAccounts = new FakeStaffAccountRepository();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner" }));
    const enroll = new EnrollTotp(staffAccounts, new FakeTotpService(), new FakePasswordHasher());

    const result = await enroll.execute({ staffAccountId: "owner-1", accountLabel: "owner-1" });
    expect(new Set(result.backupCodes).size).toBe(10);

    const updated = await staffAccounts.findById("owner-1");
    expect(updated?.backupCodeHashes).toHaveLength(10);
    expect(updated?.backupCodeHashes).not.toContain(result.backupCodes[0]);
    expect(updated?.totpEnabled).toBe(false);
  });

  it("only activates TOTP once a real code is proven, and audit-logs it", async () => {
    const staffAccounts = new FakeStaffAccountRepository();
    staffAccounts.seed(
      buildStaffAccount({ id: "owner-1", role: "owner", totpSecretEncrypted: "secret", totpEnabled: false })
    );
    const auditLog = new FakeAuditLogRepository();
    const confirm = new ConfirmTotpEnrollment(staffAccounts, new FakeTotpService(), auditLog);

    await expect(confirm.execute({ staffAccountId: "owner-1", code: "000000" })).rejects.toThrow(
      InvalidTotpCodeError
    );

    await confirm.execute({ staffAccountId: "owner-1", code: VALID_TOTP_CODE });
    const updated = await staffAccounts.findById("owner-1");
    expect(updated?.totpEnabled).toBe(true);
    expect(auditLog.entries.at(-1)?.action).toBe("auth.totp_enrolled");
  });
});
