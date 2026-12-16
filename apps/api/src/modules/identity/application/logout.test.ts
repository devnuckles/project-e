import { describe, expect, it } from "bun:test";
import { Logout } from "./logout";
import { IssueSession } from "./issue-session";
import { FakeAuditLogRepository, FakeRefreshTokenRepository, FakeTokenService } from "./testing/fakes";

const now = new Date("2026-01-01T00:00:00Z");

describe("Logout", () => {
  it("revokes a valid refresh token and audit-logs it", async () => {
    const refreshTokens = new FakeRefreshTokenRepository();
    const tokens = new FakeTokenService();
    const issueSession = new IssueSession(refreshTokens, tokens);
    const auditLog = new FakeAuditLogRepository();
    const logout = new Logout(refreshTokens, tokens, auditLog);

    const session = await issueSession.execute({
      subjectType: "customer",
      subjectId: "+8801700000000",
      role: "customer",
      tokenVersion: 0,
      mustReenrollTotp: false,
      refreshTtlDays: 90,
      userAgent: null,
      ip: "1.1.1.1",
      now,
    });

    await logout.execute({ refreshToken: session.refreshToken, now });
    expect(auditLog.entries.at(-1)?.action).toBe("auth.logged_out");

    const found = await refreshTokens.findByTokenHash(tokens.hashOpaqueToken(session.refreshToken));
    expect(found?.isRevoked()).toBe(true);
  });

  it("is a silent no-op for a token that doesn't exist", async () => {
    const refreshTokens = new FakeRefreshTokenRepository();
    const tokens = new FakeTokenService();
    const auditLog = new FakeAuditLogRepository();
    const logout = new Logout(refreshTokens, tokens, auditLog);

    await logout.execute({ refreshToken: "never-issued", now });
    expect(auditLog.entries).toHaveLength(0);
  });
});
