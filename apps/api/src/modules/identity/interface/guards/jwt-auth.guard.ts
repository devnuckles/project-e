import { Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { IDENTITY_TOKENS } from "../../identity.tokens";
import type { AccessTokenClaims, TokenService } from "../../domain/ports/token.service";
import type { StaffAccountRepository } from "../../domain/ports/staff-account.repository";

export interface AuthenticatedRequest extends Request {
  user: AccessTokenClaims;
}

/**
 * Verifies the access token's signature/expiry, then re-checks its
 * embedded tokenVersion against the current staff_accounts row —
 * specs/auth.md #12 and Test case 5: a demoted user's still-unexpired
 * access token must be rejected immediately, not just after 15 minutes.
 * Customer tokens carry a fixed tokenVersion of 0 and skip that re-check
 * (no customer account row exists to compare against in R1).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService,
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedException();
    }

    const claims = this.tokens.verifyAccessToken(header.slice("Bearer ".length));
    if (!claims) {
      throw new UnauthorizedException();
    }

    if (claims.subjectType === "staff") {
      const account = await this.staffAccounts.findById(claims.sub);
      if (!account || !account.active || account.tokenVersion !== claims.tokenVersion) {
        throw new UnauthorizedException();
      }
    }

    request.user = claims;
    return true;
  }
}
