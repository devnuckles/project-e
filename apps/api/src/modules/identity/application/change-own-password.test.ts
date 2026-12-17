import { describe, expect, it } from "bun:test";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { InvalidCredentialsError } from "../domain/identity.errors";
import { RefreshToken } from "../domain/refresh-token.entity";
import { ChangeOwnPassword } from "./change-own-password";
import {
  FakeAuditLogRepository,
  FakePasswordHasher,
  FakeRefreshTokenRepository,
  FakeStaffAccountRepository,
  buildStaffAccount,
} from "./testing/fakes";

const now = new Date("2026-01-01T00:00:00Z");

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const refreshTokens = new FakeRefreshTokenRepository();
  const auditLog = new FakeAuditLogRepository();
  const useCase = new ChangeOwnPassword(staffAccounts, refreshTokens, new FakePasswordHasher(), auditLog);
  return { staffAccounts, refreshTokens, auditLog, useCase };
}

describe("ChangeOwnPassword", () => {
  // specs/staff-management.md Test case 5.
  it("changes the password, bumps token_version, and revokes every other refresh token for the account", async () => {
    const { staffAccounts, refreshTokens, auditLog, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", tokenVersion: 1 }));
    await refreshTokens.create(
      new RefreshToken({
        id: "rt-1",
        subjectType: "staff",
        subjectId: "staff-1",
        tokenHash: "hash:rt-1",
        familyId: "family-1",
        issuedAt: now,
        expiresAt: new Date(now.getTime() + 1000 * 60 * 60 * 24 * 30),
        revokedAt: null,
        replacedBy: null,
        userAgent: null,
        ip: null,
      })
    );

    await useCase.execute({
      staffAccountId: "staff-1",
      currentPassword: "correct-password",
      newPassword: "a-new-strong-password",
      now,
    });

    const account = await staffAccounts.findById("staff-1");
    expect(account?.tokenVersion).toBe(2);
    expect(account?.toProps().passwordHash).not.toBe("hashed:correct-password");

    const token = await refreshTokens.findByTokenHash("hash:rt-1");
    expect(token?.isRevoked()).toBe(true);

    expect(auditLog.entries.at(-1)?.action).toBe("auth.password_changed");
    expect(auditLog.entries.at(-1)?.before).toBeNull();
    expect(auditLog.entries.at(-1)?.after).toBeNull();
  });

  // specs/staff-management.md Test case 6.
  it("rejects the wrong current password, leaving the account and sessions untouched", async () => {
    const { staffAccounts, refreshTokens, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", tokenVersion: 1 }));

    await expect(
      useCase.execute({ staffAccountId: "staff-1", currentPassword: "wrong", newPassword: "a-new-strong-password", now })
    ).rejects.toThrow(InvalidCredentialsError);

    expect((await staffAccounts.findById("staff-1"))?.tokenVersion).toBe(1);
    expect(await refreshTokens.findByTokenHash("hash:rt-1")).toBeNull();
  });

  // specs/staff-management.md #8.
  it("rejects a password change against a deactivated account with the same not-found error as a nonexistent id", async () => {
    const { staffAccounts, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", active: false }));

    await expect(
      useCase.execute({
        staffAccountId: "staff-1",
        currentPassword: "correct-password",
        newPassword: "a-new-strong-password",
        now,
      })
    ).rejects.toThrow(NotFoundDomainError);
  });
});
