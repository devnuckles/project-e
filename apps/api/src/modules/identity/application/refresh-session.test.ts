import { describe, expect, it } from "bun:test";
import { RefreshSession } from "./refresh-session";
import { IssueSession } from "./issue-session";
import { InvalidRefreshTokenError, RefreshReuseDetectedError } from "../domain/identity.errors";
import {
  FakeAuditLogRepository,
  FakeRefreshTokenRepository,
  FakeStaffAccountRepository,
  FakeTokenService,
  buildStaffAccount,
  fakeIdentityConfig,
} from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const refreshTokens = new FakeRefreshTokenRepository();
  const tokens = new FakeTokenService();
  const issueSession = new IssueSession(refreshTokens, tokens);
  const auditLog = new FakeAuditLogRepository();
  const refresh = new RefreshSession(refreshTokens, staffAccounts, tokens, auditLog, issueSession, fakeIdentityConfig());
  return { staffAccounts, refreshTokens, tokens, issueSession, auditLog, refresh };
}

const t0 = new Date("2026-01-01T00:00:00Z");
const t1 = new Date("2026-01-01T00:05:00Z");

describe("RefreshSession", () => {
  it("rejects a refresh token that was never issued", async () => {
    const { refresh } = setup();
    await expect(
      refresh.execute({ refreshToken: "never-issued", ip: "1.1.1.1", userAgent: null, now: t0 })
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it("rotates a valid customer refresh token and returns a new pair", async () => {
    const { issueSession, refresh } = setup();
    const first = await issueSession.execute({
      subjectType: "customer",
      subjectId: "+8801700000000",
      role: "customer",
      tokenVersion: 0,
      mustReenrollTotp: false,
      refreshTtlDays: 90,
      userAgent: null,
      ip: "1.1.1.1",
      now: t0,
    });

    const rotated = await refresh.execute({ refreshToken: first.refreshToken, ip: "1.1.1.1", userAgent: null, now: t1 });
    expect(rotated.refreshToken).not.toBe(first.refreshToken);
  });

  it("re-reads the staff account's current tokenVersion on refresh, not the stale one from login", async () => {
    const { staffAccounts, issueSession, tokens, refresh } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", tokenVersion: 3 }));
    const first = await issueSession.execute({
      subjectType: "staff",
      subjectId: "staff-1",
      role: "order_desk",
      tokenVersion: 3,
      mustReenrollTotp: false,
      refreshTtlDays: 30,
      userAgent: null,
      ip: "1.1.1.1",
      now: t0,
    });

    // Role changed between login and refresh, bumping tokenVersion.
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "manager", tokenVersion: 4 }));

    const rotated = await refresh.execute({ refreshToken: first.refreshToken, ip: "1.1.1.1", userAgent: null, now: t1 });
    const claims = tokens.verifyAccessToken(rotated.accessToken);
    expect(claims?.tokenVersion).toBe(4);
    expect(claims?.role).toBe("manager");
  });

  it("detects reuse of an already-rotated token and revokes the whole family", async () => {
    const { issueSession, refresh } = setup();
    const first = await issueSession.execute({
      subjectType: "customer",
      subjectId: "+8801700000000",
      role: "customer",
      tokenVersion: 0,
      mustReenrollTotp: false,
      refreshTtlDays: 90,
      userAgent: null,
      ip: "1.1.1.1",
      now: t0,
    });
    const rotated = await refresh.execute({ refreshToken: first.refreshToken, ip: "1.1.1.1", userAgent: null, now: t1 });

    // The original token has now been rotated away; presenting it again is reuse.
    await expect(
      refresh.execute({ refreshToken: first.refreshToken, ip: "9.9.9.9", userAgent: null, now: t1 })
    ).rejects.toThrow(RefreshReuseDetectedError);

    // The whole family is revoked, so even the legitimately-rotated successor is now dead
    // (RefreshSession treats any revoked token the same as a reused one).
    await expect(
      refresh.execute({ refreshToken: rotated.refreshToken, ip: "1.1.1.1", userAgent: null, now: t1 })
    ).rejects.toThrow(RefreshReuseDetectedError);
  });

  it("rejects a refresh for a deactivated staff account and revokes its family", async () => {
    const { staffAccounts, issueSession, refresh } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", active: true }));
    const first = await issueSession.execute({
      subjectType: "staff",
      subjectId: "staff-1",
      role: "order_desk",
      tokenVersion: 1,
      mustReenrollTotp: false,
      refreshTtlDays: 30,
      userAgent: null,
      ip: "1.1.1.1",
      now: t0,
    });

    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", active: false }));
    await expect(
      refresh.execute({ refreshToken: first.refreshToken, ip: "1.1.1.1", userAgent: null, now: t1 })
    ).rejects.toThrow(InvalidRefreshTokenError);
  });
});
