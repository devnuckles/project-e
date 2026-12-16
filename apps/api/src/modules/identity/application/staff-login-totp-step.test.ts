import { describe, expect, it } from "bun:test";
import { StaffLoginTotpStep } from "./staff-login-totp-step";
import { IssueSession } from "./issue-session";
import { InvalidPendingLoginError, InvalidTotpCodeError } from "../domain/identity.errors";
import {
  FakeAuditLogRepository,
  FakePasswordHasher,
  FakeRateLimiter,
  FakeRefreshTokenRepository,
  FakeStaffAccountRepository,
  FakeTokenService,
  FakeTotpService,
  VALID_TOTP_CODE,
  buildStaffAccount,
  fakeIdentityConfig,
} from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const tokens = new FakeTokenService();
  const passwordHasher = new FakePasswordHasher();
  const issueSession = new IssueSession(new FakeRefreshTokenRepository(), tokens);
  const step = new StaffLoginTotpStep(
    staffAccounts,
    tokens,
    new FakeTotpService(),
    passwordHasher,
    new FakeRateLimiter(),
    new FakeAuditLogRepository(),
    issueSession,
    fakeIdentityConfig()
  );
  return { staffAccounts, step, tokens, passwordHasher };
}

const now = new Date("2026-01-01T00:00:00Z");

describe("StaffLoginTotpStep", () => {
  it("rejects a pending-login token that doesn't verify", async () => {
    const { step } = setup();
    await expect(
      step.execute({ pendingLoginToken: "garbage", code: VALID_TOTP_CODE, ip: "1.1.1.1", userAgent: null, now })
    ).rejects.toThrow(InvalidPendingLoginError);
  });

  it("completes login with a correct TOTP code", async () => {
    const { staffAccounts, step, tokens } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", totpEnabled: true, totpSecretEncrypted: "secret" }));
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });
    const result = await step.execute({ pendingLoginToken, code: VALID_TOTP_CODE, ip: "1.1.1.1", userAgent: null, now });
    expect(result.accessToken).toBeTruthy();
    expect(result.mustReenrollTotp).toBe(false);
  });

  it("rejects an incorrect TOTP code and a non-matching backup code", async () => {
    const { staffAccounts, step, tokens } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", totpEnabled: true, totpSecretEncrypted: "secret" }));
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });
    await expect(
      step.execute({ pendingLoginToken, code: "000000", ip: "1.1.1.1", userAgent: null, now })
    ).rejects.toThrow(InvalidTotpCodeError);
  });

  it("accepts a backup code, consumes it and flips mustReenrollTotp", async () => {
    const { staffAccounts, step, tokens, passwordHasher } = setup();
    const backupCode = "9999999999";
    const backupCodeHash = await passwordHasher.hash(backupCode);
    staffAccounts.seed(
      buildStaffAccount({
        id: "owner-1",
        role: "owner",
        totpEnabled: true,
        totpSecretEncrypted: "secret",
        backupCodeHashes: [backupCodeHash],
      })
    );
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });
    const result = await step.execute({ pendingLoginToken, code: backupCode, ip: "1.1.1.1", userAgent: null, now });
    expect(result.mustReenrollTotp).toBe(true);

    const updated = await staffAccounts.findById("owner-1");
    expect(updated?.backupCodeHashes).toHaveLength(0);
  });
});
