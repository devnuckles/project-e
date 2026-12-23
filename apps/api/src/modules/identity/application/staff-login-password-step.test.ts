import { describe, expect, it } from "bun:test";
import { StaffLoginPasswordStep } from "./staff-login-password-step";
import { CaptchaGate } from "./captcha-gate";
import { CaptchaChallenge } from "../domain/captcha-challenge.entity";
import { IssueSession } from "./issue-session";
import { AccountLockedError, InvalidCaptchaError, InvalidCredentialsError } from "../domain/identity.errors";
import { STAFF_ROLES } from "../domain/identity.types";
import {
  FakeAuditLogRepository,
  FakeCaptchaChallengeRepository,
  FakeFeatureFlagReader,
  FakeRateLimiter,
  FakePasswordHasher,
  FakeRefreshTokenRepository,
  FakeSecretHasher,
  FakeStaffAccountRepository,
  FakeTokenService,
  buildStaffAccount,
  fakeIdentityConfig,
} from "./testing/fakes";

// Every test here runs with the captcha flag off and every per-role mandatory-2FA
// flag off (the registry defaults) unless a test says otherwise — captcha behaviour
// itself is covered by captcha-gate.test.ts.
function setup(opts: { captchaEnabled?: boolean; totpRequiredRoles?: readonly string[] } = {}) {
  const staffAccounts = new FakeStaffAccountRepository();
  const tokens = new FakeTokenService();
  const issueSession = new IssueSession(new FakeRefreshTokenRepository(), tokens);
  const auditLog = new FakeAuditLogRepository();
  const rateLimiter = new FakeRateLimiter();
  const captchaChallenges = new FakeCaptchaChallengeRepository();
  const secretHasher = new FakeSecretHasher();
  const featureFlags = new FakeFeatureFlagReader({
    "auth.login_captcha": opts.captchaEnabled ?? false,
    ...Object.fromEntries(
      STAFF_ROLES.map((role) => [`auth.totp_required.${role}`, (opts.totpRequiredRoles ?? []).includes(role)])
    ),
  });
  const captchaGate = new CaptchaGate(captchaChallenges, secretHasher, featureFlags);
  const step = new StaffLoginPasswordStep(
    staffAccounts,
    new FakePasswordHasher(),
    rateLimiter,
    tokens,
    auditLog,
    issueSession,
    captchaGate,
    fakeIdentityConfig(),
    featureFlags
  );
  return { staffAccounts, step, auditLog, rateLimiter, captchaChallenges, secretHasher, featureFlags };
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

  it("requires TOTP setup for a role with the mandatory-2FA flag on that has never enrolled", async () => {
    const { staffAccounts, step } = setup({ totpRequiredRoles: ["owner"] });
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

  it("issues a session directly for an owner with no TOTP enrolled when auth.totp_required.owner is left at its default (off)", async () => {
    const { staffAccounts, step } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", totpEnabled: false }));
    const result = await step.execute({
      identifier: "owner-1@queensexport.example",
      password: "correct-password",
      ip: "1.1.1.1",
      userAgent: null,
      now,
    });
    expect(result.status).toBe("session_issued");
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

  it("rejects login with a missing captcha answer when auth.login_captcha is on", async () => {
    const { staffAccounts, step } = setup({ captchaEnabled: true });
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk" }));
    await expect(
      step.execute({
        identifier: "staff-1@queensexport.example",
        password: "correct-password",
        ip: "1.1.1.1",
        userAgent: null,
        now,
      })
    ).rejects.toThrow(InvalidCaptchaError);
  });

  it("logs in with a valid captcha answer when auth.login_captcha is on", async () => {
    const { staffAccounts, step, captchaChallenges, secretHasher } = setup({ captchaEnabled: true });
    staffAccounts.seed(buildStaffAccount({ id: "packer-1", role: "packer", totpEnabled: false }));
    await captchaChallenges.create(
      new CaptchaChallenge({
        id: "c1",
        codeHash: secretHasher.hash("1234"),
        expiresAt: new Date(now.getTime() + 60_000),
        consumedAt: null,
      })
    );

    const result = await step.execute({
      identifier: "packer-1@queensexport.example",
      password: "correct-password",
      captchaChallengeId: "c1",
      captchaAnswer: "1234",
      ip: "1.1.1.1",
      userAgent: null,
      now,
    });
    expect(result.status).toBe("session_issued");
  });
});
