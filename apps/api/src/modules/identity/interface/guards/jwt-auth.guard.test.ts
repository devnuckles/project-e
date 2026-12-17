import { describe, expect, it } from "bun:test";
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { JwtAuthGuard, type AuthenticatedRequest } from "./jwt-auth.guard";
import { FakeStaffAccountRepository, FakeTokenService, buildStaffAccount } from "../../application/testing/fakes";

function contextWithHeader(authorization: string | undefined): { context: ExecutionContext; request: Partial<AuthenticatedRequest> } {
  const request: Partial<AuthenticatedRequest> = { headers: authorization ? { authorization } : {} };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
  return { context, request };
}

/** By default no route declares @AllowMustReenrollTotp(). */
function reflectorReturning(allowMustReenrollTotp: boolean | undefined = undefined): Reflector {
  return { getAllAndOverride: () => allowMustReenrollTotp } as unknown as Reflector;
}

describe("JwtAuthGuard", () => {
  it("rejects a missing bearer header", async () => {
    const guard = new JwtAuthGuard(new FakeTokenService(), new FakeStaffAccountRepository(), reflectorReturning());
    const { context } = contextWithHeader(undefined);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it("rejects a token that doesn't verify", async () => {
    const guard = new JwtAuthGuard(new FakeTokenService(), new FakeStaffAccountRepository(), reflectorReturning());
    const { context } = contextWithHeader("Bearer garbage");
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it("accepts a customer token without re-checking any staff account", async () => {
    const tokens = new FakeTokenService();
    const guard = new JwtAuthGuard(tokens, new FakeStaffAccountRepository(), reflectorReturning());
    const accessToken = tokens.signAccessToken({
      sub: "+8801700000000",
      subjectType: "customer",
      role: "customer",
      tokenVersion: 0,
      mustReenrollTotp: false,
    });
    const { context, request } = contextWithHeader(`Bearer ${accessToken}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user?.sub).toBe("+8801700000000");
  });

  it("rejects a still-unexpired staff token whose tokenVersion no longer matches the account (role change / demotion)", async () => {
    const staffAccounts = new FakeStaffAccountRepository();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", tokenVersion: 2 }));
    const tokens = new FakeTokenService();
    const guard = new JwtAuthGuard(tokens, staffAccounts, reflectorReturning());

    // Token was signed while tokenVersion was 1; the account has since moved to 2.
    const staleAccessToken = tokens.signAccessToken({
      sub: "staff-1",
      subjectType: "staff",
      role: "order_desk",
      tokenVersion: 1,
      mustReenrollTotp: false,
    });
    const { context } = contextWithHeader(`Bearer ${staleAccessToken}`);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it("rejects a token for a deactivated staff account", async () => {
    const staffAccounts = new FakeStaffAccountRepository();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", tokenVersion: 1, active: false }));
    const tokens = new FakeTokenService();
    const guard = new JwtAuthGuard(tokens, staffAccounts, reflectorReturning());
    const accessToken = tokens.signAccessToken({
      sub: "staff-1",
      subjectType: "staff",
      role: "order_desk",
      tokenVersion: 1,
      mustReenrollTotp: false,
    });
    const { context } = contextWithHeader(`Bearer ${accessToken}`);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it("accepts a matching staff tokenVersion", async () => {
    const staffAccounts = new FakeStaffAccountRepository();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "order_desk", tokenVersion: 1 }));
    const tokens = new FakeTokenService();
    const guard = new JwtAuthGuard(tokens, staffAccounts, reflectorReturning());
    const accessToken = tokens.signAccessToken({
      sub: "staff-1",
      subjectType: "staff",
      role: "order_desk",
      tokenVersion: 1,
      mustReenrollTotp: false,
    });
    const { context } = contextWithHeader(`Bearer ${accessToken}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  // Bug fix coverage: mustReenrollTotp lockout (specs/auth.md Edge cases'
  // "lost authenticator app", Test case 7).
  it("rejects a mustReenrollTotp account on a route with no @AllowMustReenrollTotp()", async () => {
    const staffAccounts = new FakeStaffAccountRepository();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "owner", tokenVersion: 1, mustReenrollTotp: true }));
    const tokens = new FakeTokenService();
    const guard = new JwtAuthGuard(tokens, staffAccounts, reflectorReturning(undefined));
    // The claim embedded at the backup-code login is irrelevant here on its own —
    // the guard re-reads the fresh account row, which is what actually carries the flag.
    const accessToken = tokens.signAccessToken({
      sub: "staff-1",
      subjectType: "staff",
      role: "owner",
      tokenVersion: 1,
      mustReenrollTotp: true,
    });
    const { context } = contextWithHeader(`Bearer ${accessToken}`);
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it("allows a mustReenrollTotp account through a route marked @AllowMustReenrollTotp()", async () => {
    const staffAccounts = new FakeStaffAccountRepository();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "owner", tokenVersion: 1, mustReenrollTotp: true }));
    const tokens = new FakeTokenService();
    const guard = new JwtAuthGuard(tokens, staffAccounts, reflectorReturning(true));
    const accessToken = tokens.signAccessToken({
      sub: "staff-1",
      subjectType: "staff",
      role: "owner",
      tokenVersion: 1,
      mustReenrollTotp: true,
    });
    const { context } = contextWithHeader(`Bearer ${accessToken}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it("lets a request through once the account's mustReenrollTotp is cleared, even with a stale token claim", async () => {
    const staffAccounts = new FakeStaffAccountRepository();
    staffAccounts.seed(buildStaffAccount({ id: "staff-1", role: "owner", tokenVersion: 1, mustReenrollTotp: false }));
    const tokens = new FakeTokenService();
    const guard = new JwtAuthGuard(tokens, staffAccounts, reflectorReturning(undefined));
    // Token claim still says true (issued before re-enrollment was confirmed) —
    // the guard must trust the fresh DB row, not this stale claim.
    const accessToken = tokens.signAccessToken({
      sub: "staff-1",
      subjectType: "staff",
      role: "owner",
      tokenVersion: 1,
      mustReenrollTotp: true,
    });
    const { context } = contextWithHeader(`Bearer ${accessToken}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
