import { describe, expect, it } from "bun:test";
import { StaffLoginPasswordStep } from "./staff-login-password-step";
import { IssueSession } from "./issue-session";
import { AccountLockedError, InvalidCredentialsError } from "../domain/identity.errors";
import {
  FakeAuditLogRepository,
  FakeRateLimiter,
  FakePasswordHasher,
  FakeRefreshTokenRepository,
  FakeStaffAccountRepository,
  FakeTokenService,
  buildStaffAccount,
  fakeIdentityConfig,
} from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const tokens = new FakeTokenService();
  const issueSession = new IssueSession(new FakeRefreshTokenRepository(), tokens);
  const auditLog = new FakeAuditLogRepository();
  const rateLimiter = new FakeRateLimiter();
  const step = new StaffLoginPasswordStep(
    staffAccounts,
    new FakePasswordHasher(),
    rateLimiter,
    tokens,
    auditLog,
    issueSession,
    fakeIdentityConfig()
  );
  return { staffAccounts, step, auditLog, rateLimiter };
}

const now = new Date("2026-01-01T00:00:00Z");

describe("StaffLoginPasswordStep", () => {
  it("rejects an unknown identifier with the generic error and logs the attempt", async () => {
    const { step, auditLog } = setup();
    await expect(
      step.execute({ identifier: "ghost@queensexport.example", password: "x", ip: "1.1.1.1", userAgent: null, now })
    ).rejects.toThrow(InvalidCredentialsError);
    expect(auditLog.entries.at(-1)?.action).toBe("auth.login_failed");
  });

  it("rejects a wrong password with the same generic error", async () => {
    const { staffAccounts, step } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk" }));
    await expect(
      step.execute({
        identifier: "staff-1@queensexport.example",
        password: "wrong",
        ip: "1.1.1.1",
        userAgent: null,
        now,
      })
    ).rejects.toThrow(InvalidCredentialsError);
  });

  it("rejects a deactivated account even with the correct password", async () => {
    const { staffAccounts, step } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", active: false }));
    await expect(
      step.execute({
        identifier: "staff-1@queensexport.example",
        password: "correct-password",
        ip: "1.1.1.1",
        userAgent: null,
        now,
      })
    ).rejects.toThrow(InvalidCredentialsError);
  });

  it("requires TOTP setup for a mandatory-2FA role that has never enrolled", async () => {
    const { staffAccounts, step } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", totpEnabled: false }));
    const result = await step.execute({
      identifier: "owner-1@queensexport.example",
      password: "correct-password",
      ip: "1.1.1.1",
      userAgent: null,
      now,
    });
    expect(result.status).toBe("requires_totp_setup");
  });

  it("requires a TOTP code when the account already has TOTP enabled", async () => {
    const { staffAccounts, step } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", totpEnabled: true }));
    const result = await step.execute({
      identifier: "owner-1@queensexport.example",
      password: "correct-password",
      ip: "1.1.1.1",
      userAgent: null,
      now,
    });
    expect(result.status).toBe("requires_totp_code");
  });

  it("issues a session directly for a non-mandatory-2FA role with no TOTP enrolled", async () => {
    const { staffAccounts, step, auditLog } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "packer-1", role: "packer", totpEnabled: false }));
    const result = await step.execute({
      identifier: "packer-1@queensexport.example",
      password: "correct-password",
      ip: "1.1.1.1",
      userAgent: null,
      now,
    });
    expect(result.status).toBe("session_issued");
    expect(auditLog.entries.at(-1)?.action).toBe("auth.login_succeeded");
  });

  it("locks out after the per-account rate limit is exhausted", async () => {
    const { staffAccounts, step, rateLimiter } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk" }));
    rateLimiter.blockedKeys.add("login:account:staff-1");
    await expect(
      step.execute({
        identifier: "staff-1@queensexport.example",
        password: "correct-password",
        ip: "1.1.1.1",
        userAgent: null,
        now,
      })
    ).rejects.toThrow(AccountLockedError);
  });
});
