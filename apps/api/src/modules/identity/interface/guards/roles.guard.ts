import { ForbiddenException, Injectable, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { StaffRole } from "../../domain/identity.types";
import { ROLES_KEY } from "./roles.decorator";
import type { AuthenticatedRequest } from "./jwt-auth.guard";

/** Runs after JwtAuthGuard; enforces @Roles() against request.user.role. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<StaffRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!requiredRoles.includes(request.user.role as StaffRole)) {
      throw new ForbiddenException();
    }
    return true;
  }
}
