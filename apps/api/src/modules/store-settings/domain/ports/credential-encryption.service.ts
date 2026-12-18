/**
 * specs/store-settings.md "Security notes" — AES-256-GCM, same algorithm and
 * on-wire format as identity/infrastructure/otplib-totp.service.ts's
 * TOTP-secret encryption, but keyed by a separate env var
 * (SETTINGS_CREDENTIAL_ENCRYPTION_KEY) since a key is never reused across
 * cryptographic purposes in this codebase.
 */
export interface CredentialEncryptionService {
  encrypt(plaintext: string): string;
  decrypt(payload: string): string;
}
