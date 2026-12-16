import { describe, expect, it } from "bun:test";
import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { RolesGuard } from "./roles.guard";
import type { StaffRole } from "../../domain/identity.types";
import type { AuthenticatedRequest } from "./jwt-auth.guard";

function contextWithRole(role: StaffRole): ExecutionContext {
  const request: Partial<AuthenticatedRequest> = { user: { sub: "staff-1", subjectType: "staff", role, tokenVersion: 1, mustReenrollTotp: false } };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

function reflectorReturning(requiredRoles: StaffRole[] | undefined): Reflector {
  return { getAllAndOverride: () => requiredRoles } as unknown as Reflector;
}

describe("RolesGuard", () => {
  it("allows any authenticated role when the route declares no @Roles()", () => {
    const guard = new RolesGuard(reflectorReturning(undefined));
    expect(guard.canActivate(contextWithRole("packer"))).toBe(true);
  });

  it("allows a role that is in the required list", () => {
    const guard = new RolesGuard(reflectorReturning(["owner", "manager"]));
    expect(guard.canActivate(contextWithRole("manager"))).toBe(true);
  });

  it("rejects a role that is not in the required list", () => {
    const guard = new RolesGuard(reflectorReturning(["owner", "manager"]));
    expect(() => guard.canActivate(contextWithRole("packer"))).toThrow(ForbiddenException);
  });
});
