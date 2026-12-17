import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { IDENTITY_TOKENS } from "../../identity.tokens";
import type { AccessTokenClaims, TokenService } from "../../domain/ports/token.service";
import type { StaffAccountRepository } from "../../domain/ports/staff-account.repository";
import { ALLOW_MUST_REENROLL_TOTP_KEY } from "./allow-must-reenroll-totp.decorator";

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
 *
 * Also enforces mustReenrollTotp (specs/auth.md Edge cases' "lost
 * authenticator app", Test case 7): a staff account that just logged in
 * with a backup code is blocked from every route except the ones marked
 * @AllowMustReenrollTotp() (the enroll/confirm pair that clears the flag).
 * This reads the *current* staff_accounts row, not the claim embedded in
 * the access token at issuance — the same reason the tokenVersion check
 * above re-reads the row instead of trusting the token: the flag can be
 * cleared mid-token-lifetime (by confirm) and must take effect immediately,
 * not only once the token is refreshed.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService,
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    private readonly reflector: Reflector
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

      if (account.mustReenrollTotp) {
        const allowed = this.reflector.getAllAndOverride<boolean | undefined>(ALLOW_MUST_REENROLL_TOTP_KEY, [
          context.getHandler(),
          context.getClass(),
        ]);
        if (!allowed) {
          throw new ForbiddenException("TOTP re-enrollment required before continuing.");
        }
      }
    }

    request.user = claims;
    return true;
  }
}
