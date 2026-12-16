import { describe, expect, it } from "bun:test";
import { UnauthorizedException, type ExecutionContext } from "@nestjs/common";
import { JwtAuthGuard, type AuthenticatedRequest } from "./jwt-auth.guard";
import { FakeStaffAccountRepository, FakeTokenService, buildStaffAccount } from "../../application/testing/fakes";

function contextWithHeader(authorization: string | undefined): { context: ExecutionContext; request: Partial<AuthenticatedRequest> } {
  const request: Partial<AuthenticatedRequest> = { headers: authorization ? { authorization } : {} };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe("JwtAuthGuard", () => {
  it("rejects a missing bearer header", async () => {
    const guard = new JwtAuthGuard(new FakeTokenService(), new FakeStaffAccountRepository());
    const { context } = contextWithHeader(undefined);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it("rejects a token that doesn't verify", async () => {
    const guard = new JwtAuthGuard(new FakeTokenService(), new FakeStaffAccountRepository());
    const { context } = contextWithHeader("Bearer garbage");
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it("accepts a customer token without re-checking any staff account", async () => {
    const tokens = new FakeTokenService();
    const guard = new JwtAuthGuard(tokens, new FakeStaffAccountRepository());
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
    const guard = new JwtAuthGuard(tokens, staffAccounts);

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
    const guard = new JwtAuthGuard(tokens, staffAccounts);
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
    const guard = new JwtAuthGuard(tokens, staffAccounts);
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
});
