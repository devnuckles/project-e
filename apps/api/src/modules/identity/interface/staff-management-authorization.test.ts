import "reflect-metadata";
import { describe, expect, it } from "bun:test";
import { ROLES_KEY } from "./guards/roles.decorator";
import { StaffManagementController } from "./staff-management.controller";

/**
 * specs/staff-management.md: every endpoint in this spec is Owner-only
 * (except self-service change-password, which lives on IdentityController
 * instead). RolesGuard itself is already covered by roles.guard.test.ts —
 * this just confirms StaffManagementController actually declares the
 * @Roles("owner") metadata RolesGuard reads, since this controller is
 * RolesGuard's first real consumer outside Catalog/Inventory.
 */
describe("StaffManagementController authorization", () => {
  it('declares @Roles("owner") at the class level — every route is Owner-only', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, StaffManagementController) as unknown;
    expect(roles).toEqual(["owner"]);
  });
});
