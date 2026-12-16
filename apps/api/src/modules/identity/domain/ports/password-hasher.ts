/**
 * Argon2id, for secrets a human has to type and re-type (passwords, backup
 * codes) — deliberately slow. Implemented with Bun's built-in
 * `Bun.password` (apps/api/README.md explains why not the `argon2` npm
 * package). Not used for high-volume, short-lived secrets like OTP codes —
 * see SecretHasher for those.
 */
export interface PasswordHasher {
  hash(plaintext: string): Promise<string>;
  verify(plaintext: string, hash: string): Promise<boolean>;
}
