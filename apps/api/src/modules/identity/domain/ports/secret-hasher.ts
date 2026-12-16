/**
 * Fast, deterministic (HMAC-based) hashing for short-lived, rate-limited,
 * already-low-entropy secrets — 6-digit OTP codes. Argon2id's deliberate
 * slowness buys nothing here (the secret is rate-limited and expires in
 * minutes) and would add needless latency to every OTP verify.
 */
export interface SecretHasher {
  hash(plaintext: string): string;
  verify(plaintext: string, hash: string): boolean;
}
