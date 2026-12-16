import type { StaffRole } from "../identity.types";

export interface AccessTokenClaims {
  readonly sub: string;
  readonly subjectType: "staff" | "customer";
  readonly role: StaffRole | "customer";
  readonly tokenVersion: number;
  readonly mustReenrollTotp: boolean;
}

export interface PendingLoginClaims {
  readonly staffAccountId: string;
}

/**
 * JWTs are used for two distinct, differently-scoped purposes: the real
 * 15-minute access token, and a short-lived "pending login" reference that
 * links login step 1 (password) to step 2 (TOTP) without a database table
 * (specs/auth.md #2-#3). Kept on one port because both are signed with the
 * same underlying secret/algorithm, just different claims and a different
 * (much shorter) expiry.
 */
export interface TokenService {
  signAccessToken(claims: AccessTokenClaims): string;
  verifyAccessToken(token: string): AccessTokenClaims | null;
  signPendingLoginToken(claims: PendingLoginClaims): string;
  verifyPendingLoginToken(token: string): PendingLoginClaims | null;
  generateOpaqueToken(): string;
  hashOpaqueToken(token: string): string;
}
