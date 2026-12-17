import { describe, expect, it } from "bun:test";
import { CompleteTotpSetup } from "./complete-totp-setup";
import { ConfirmTotpEnrollment } from "./confirm-totp-enrollment";
import { IssueSession } from "./issue-session";
import { AccountLockedError, InvalidPendingLoginError, InvalidTotpCodeError } from "../domain/identity.errors";
import {
  FakeAuditLogRepository,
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
  const auditLog = new FakeAuditLogRepository();
  const confirmTotpEnrollment = new ConfirmTotpEnrollment(staffAccounts, new FakeTotpService(), auditLog);
  const issueSession = new IssueSession(new FakeRefreshTokenRepository(), tokens);
  const rateLimiter = new FakeRateLimiter();
  const useCase = new CompleteTotpSetup(
    tokens,
    staffAccounts,
    rateLimiter,
    auditLog,
    confirmTotpEnrollment,
    issueSession,
    fakeIdentityConfig()
  );
  return { staffAccounts, tokens, auditLog, rateLimiter, useCase };
}

const now = new Date("2026-01-01T00:00:00Z");

describe("CompleteTotpSetup", () => {
  it("rejects a pending-login token that doesn't verify", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({ pendingLoginToken: "garbage", code: VALID_TOTP_CODE, ip: "1.1.1.1", userAgent: null, now })
    ).rejects.toThrow(InvalidPendingLoginError);
  });

  it("rejects a pending-login token for an account that already has TOTP enabled", async () => {
    const { staffAccounts, tokens, useCase } = setup();
    staffAccounts.seed(
      buildStaffAccount({ id: "owner-1", role: "owner", totpEnabled: true, totpSecretEncrypted: "secret" })
    );
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });
    await expect(
      useCase.execute({ pendingLoginToken, code: VALID_TOTP_CODE, ip: "1.1.1.1", userAgent: null, now })
    ).rejects.toThrow(InvalidPendingLoginError);
  });

  it("rejects an incorrect code without enabling TOTP", async () => {
    const { staffAccounts, tokens, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", totpSecretEncrypted: "secret" }));
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });
    await expect(
      useCase.execute({ pendingLoginToken, code: "000000", ip: "1.1.1.1", userAgent: null, now })
    ).rejects.toThrow(InvalidTotpCodeError);

    const updated = await staffAccounts.findById("owner-1");
    expect(updated?.totpEnabled).toBe(false);
  });

  it("is rate-limited separately from normal TOTP login attempts", async () => {
    const { staffAccounts, tokens, useCase, rateLimiter } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", totpSecretEncrypted: "secret" }));
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });
    rateLimiter.blockedKeys.add("totp-setup-confirm:account:owner-1");

    await expect(
      useCase.execute({ pendingLoginToken, code: VALID_TOTP_CODE, ip: "1.1.1.1", userAgent: null, now })
    ).rejects.toThrow(AccountLockedError);
  });

  // specs/auth.md Test case 1: Owner logs in, no TOTP enrolled yet, cannot
  // reach a session until one valid code is confirmed — this confirms it.
  it("confirms enrollment with a correct code and issues a real session", async () => {
    const { staffAccounts, tokens, auditLog, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", totpSecretEncrypted: "secret", tokenVersion: 3 }));
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });

    const result = await useCase.execute({
      pendingLoginToken,
      code: VALID_TOTP_CODE,
      ip: "1.1.1.1",
      userAgent: null,
      now,
    });

    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(result.mustReenrollTotp).toBe(false);

    const updated = await staffAccounts.findById("owner-1");
    expect(updated?.totpEnabled).toBe(true);
    expect(updated?.mustReenrollTotp).toBe(false);

    const actions = auditLog.entries.map((entry) => entry.action);
    expect(actions).toContain("auth.totp_enrolled");
    expect(actions).toContain("auth.login_succeeded");
  });
});
