export interface GeneratedTotpSecret {
  readonly secretEncrypted: string;
  readonly otpauthUri: string;
}

/**
 * TOTP generation/verification plus the symmetric encryption of the secret
 * at rest (`totp_secret_encrypted`). Verification allows the standard ±1
 * time-step window (specs/auth.md's Edge cases — clock drift).
 */
export interface TotpService {
  generateSecret(accountLabel: string): GeneratedTotpSecret;
  verify(secretEncrypted: string, code: string): boolean;
}
