import { SetMetadata } from "@nestjs/common";

export const ALLOW_MUST_REENROLL_TOTP_KEY = "allowMustReenrollTotp";

/**
 * Bug fix: mustReenrollTotp lockout wasn't enforced anywhere (specs/auth.md
 * Edge cases' "lost authenticator app", Test case 7). JwtAuthGuard now
 * rejects every staff request with 403 while the account is flagged
 * mustReenrollTotp, except routes explicitly marked with this decorator —
 * same Reflector-based metadata pattern as @Roles()/roles.decorator.ts.
 *
 * Apply this to the authenticated enroll/confirm endpoints only: a staff
 * member stuck in this state must still be able to generate a *new* TOTP
 * secret (enroll) and confirm a code against it (confirm) — those two
 * calls are what clears the flag. Every other guarded route must stay
 * blocked until then.
 */
export const AllowMustReenrollTotp = (): ReturnType<typeof SetMetadata> =>
  SetMetadata(ALLOW_MUST_REENROLL_TOTP_KEY, true);
