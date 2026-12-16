import { ForbiddenException, Injectable, type CanActivate, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

const CSRF_HEADER = "x-csrf-token";
export const CSRF_COOKIE = "csrf_token";

/**
 * Double-submit-cookie CSRF check (specs/auth.md #11), applied only to the
 * two cookie-based endpoints (/auth/refresh, /auth/logout) — bearer-token
 * requests aren't CSRF-vulnerable by themselves and don't need this.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const header = request.headers[CSRF_HEADER];
    const cookie = (request.cookies as Record<string, string | undefined> | undefined)?.[CSRF_COOKIE];

    if (!header || !cookie || header !== cookie) {
      throw new ForbiddenException("Missing or invalid CSRF token.");
    }
    return true;
  }
}
