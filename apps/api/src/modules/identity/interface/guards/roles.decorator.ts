import { SetMetadata } from "@nestjs/common";
import type { StaffRole } from "../../domain/identity.types";

export const ROLES_KEY = "roles";

/** Declares the roles allowed to call a route — RBAC enforcement lives server-side only (specs/auth.md #12). */
export const Roles = (...roles: StaffRole[]): ReturnType<typeof SetMetadata> => SetMetadata(ROLES_KEY, roles);
