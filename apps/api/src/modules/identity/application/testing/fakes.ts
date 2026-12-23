import { ConflictDomainError } from "../../../shared/domain/domain-error";
import type { AuditLogEntry, AuditLogRepository } from "../../../shared/domain/audit-log.entity";
import { StaffAccount, type StaffAccountProps } from "../../domain/staff-account.entity";
import type { StaffRole } from "../../domain/identity.types";
import type { StaffAccountRepository } from "../../domain/ports/staff-account.repository";
import { RefreshToken } from "../../domain/refresh-token.entity";
import type { RefreshTokenRepository } from "../../domain/ports/refresh-token.repository";
import { CaptchaChallenge } from "../../domain/captcha-challenge.entity";
import type { CaptchaChallengeRepository } from "../../domain/ports/captcha-challenge.repository";
import { CustomerOtpCode } from "../../domain/customer-otp-code.entity";
import type { OtpCodeRepository } from "../../domain/ports/otp-code.repository";
import type { PasswordHasher } from "../../domain/ports/password-hasher";
import type { SecretHasher } from "../../domain/ports/secret-hasher";
import type { GeneratedTotpSecret, TotpService } from "../../domain/ports/totp.service";
import type { AccessTokenClaims, PendingLoginClaims, TokenService } from "../../domain/ports/token.service";
import type { RateLimitPolicy, RateLimiter } from "../../../shared/domain/rate-limiter";
import type { SmsGateway } from "../../domain/ports/sms-gateway";
import type { FeatureFlagReader } from "../../../feature-flags/domain/ports/feature-flag-reader";

/**
 * In-memory fakes for every Identity port — this is the payoff of ports and
 * adapters (AGENTS.md's engineering standard): application-layer behaviour
 * is tested against these, never against a real Postgres.
 */

export class FakeStaffAccountRepository implements StaffAccountRepository {
  private readonly byId = new Map<string, StaffAccount>();

  seed(account: StaffAccount): void {
    this.byId.set(account.id, account);
  }

  async findByIdentifier(identifier: string): Promise<StaffAccount | null> {
    for (const account of this.byId.values()) {
      const props = account.toProps();
      if (props.email === identifier || props.phone === identifier) return account;
    }
    return null;
  }

  async findById(id: string): Promise<StaffAccount | null> {
    return this.byId.get(id) ?? null;
  }

  async findAll(): Promise<StaffAccount[]> {
    return [...this.byId.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async save(account: StaffAccount): Promise<void> {
    this.byId.set(account.id, account);
  }

  async insert(account: StaffAccount): Promise<void> {
    for (const existing of this.byId.values()) {
      const props = existing.toProps();
      const incoming = account.toProps();
      if ((incoming.email && props.email === incoming.email) || (incoming.phone && props.phone === incoming.phone)) {
        throw new ConflictDomainError("An account with this email or phone already exists.");
      }
    }
    this.byId.set(account.id, account);
  }

  async changeRole(id: string, newRole: StaffRole): Promise<StaffAccount | null> {
    const existing = this.byId.get(id);
    if (!existing) return null;
    const updated = existing.withRoleChanged(newRole);
    this.byId.set(id, updated);
    return updated;
  }

  async setActive(id: string, active: boolean, bumpTokenVersion: boolean): Promise<StaffAccount | null> {
    const existing = this.byId.get(id);
    if (!existing) return null;
    const updated = existing.withActiveSet(active, bumpTokenVersion);
    this.byId.set(id, updated);
    return updated;
  }

  async resetTotp(id: string): Promise<StaffAccount | null> {
    const existing = this.byId.get(id);
    if (!existing) return null;
    const updated = existing.withTotpReset();
    this.byId.set(id, updated);
    return updated;
  }
}

export class FakeRefreshTokenRepository implements RefreshTokenRepository {
  private readonly byId = new Map<string, RefreshToken>();

  async create(token: RefreshToken): Promise<void> {
    this.byId.set(token.id, token);
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    for (const token of this.byId.values()) {
      if (token.toProps().tokenHash === tokenHash) return token;
    }
    return null;
  }

  async markRotated(tokenId: string, replacementId: string, now: Date): Promise<void> {
    const existing = this.byId.get(tokenId);
    if (!existing) return;
    this.byId.set(tokenId, new RefreshToken({ ...existing.toProps(), replacedBy: replacementId, revokedAt: now }));
  }

  async markRevoked(tokenId: string, now: Date): Promise<void> {
    const existing = this.byId.get(tokenId);
    if (!existing) return;
    this.byId.set(tokenId, new RefreshToken({ ...existing.toProps(), revokedAt: now }));
  }

  async revokeFamily(familyId: string, now: Date): Promise<void> {
    for (const token of this.byId.values()) {
      const props = token.toProps();
      if (props.familyId === familyId && props.revokedAt === null) {
        this.byId.set(props.id, new RefreshToken({ ...props, revokedAt: now }));
      }
    }
  }

  async revokeAllForSubject(subjectType: string, subjectId: string, now: Date): Promise<void> {
    for (const token of this.byId.values()) {
      const props = token.toProps();
      if (props.subjectType === subjectType && props.subjectId === subjectId && props.revokedAt === null) {
        this.byId.set(props.id, new RefreshToken({ ...props, revokedAt: now }));
      }
    }
  }
}

export class FakeOtpCodeRepository implements OtpCodeRepository {
  private readonly byId = new Map<string, CustomerOtpCode>();

  async create(code: CustomerOtpCode): Promise<void> {
    this.byId.set(code.id, code);
  }

  async findActiveByPhone(phone: string): Promise<CustomerOtpCode | null> {
    let latest: CustomerOtpCode | null = null;
    for (const code of this.byId.values()) {
      const props = code.toProps();
      if (props.phone === phone && props.consumedAt === null) latest = code;
    }
    return latest;
  }

  async markConsumed(id: string, now: Date): Promise<void> {
    const existing = this.byId.get(id);
    if (!existing) return;
    this.byId.set(id, new CustomerOtpCode({ ...existing.toProps(), consumedAt: now }));
  }

  async invalidateActiveForPhone(phone: string, now: Date): Promise<void> {
    for (const code of this.byId.values()) {
      const props = code.toProps();
      if (props.phone === phone && props.consumedAt === null) {
        this.byId.set(props.id, new CustomerOtpCode({ ...props, consumedAt: now }));
      }
    }
  }
}

export class FakeCaptchaChallengeRepository implements CaptchaChallengeRepository {
  private readonly byId = new Map<string, CaptchaChallenge>();

  async create(challenge: CaptchaChallenge): Promise<void> {
    this.byId.set(challenge.id, challenge);
  }

  async findById(id: string): Promise<CaptchaChallenge | null> {
    return this.byId.get(id) ?? null;
  }

  async markConsumed(id: string, now: Date): Promise<void> {
    const existing = this.byId.get(id);
    if (!existing) return;
    this.byId.set(id, new CaptchaChallenge({ ...existing.toProps(), consumedAt: now }));
  }
}

export class FakeAuditLogRepository implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];

  async record(entry: AuditLogEntry): Promise<void> {
    this.entries.push(entry);
  }
}

/** Defaults every flag to enabled, matching the real registry's defaults — tests override per-key to exercise the disabled path. */
export class FakeFeatureFlagReader implements FeatureFlagReader {
  constructor(private readonly overrides: Record<string, boolean> = {}) {}

  async isEnabled(key: string): Promise<boolean> {
    return this.overrides[key] ?? true;
  }
}

/** Deterministic, fast stand-in — real code uses Bun.password (argon2id). */
export class FakePasswordHasher implements PasswordHasher {
  async hash(plaintext: string): Promise<string> {
    return `hashed:${plaintext}`;
  }

  async verify(plaintext: string, hash: string): Promise<boolean> {
    return hash === `hashed:${plaintext}`;
  }
}

export class FakeSecretHasher implements SecretHasher {
  hash(plaintext: string): string {
    return `hashed:${plaintext}`;
  }

  verify(plaintext: string, hash: string): boolean {
    return hash === `hashed:${plaintext}`;
  }
}

export const VALID_TOTP_CODE = "123456";

export class FakeTotpService implements TotpService {
  generateSecret(accountLabel: string): GeneratedTotpSecret {
    return { secretEncrypted: `secret:${accountLabel}`, otpauthUri: `otpauth://totp/${accountLabel}` };
  }

  verify(_secretEncrypted: string, code: string): boolean {
    return code === VALID_TOTP_CODE;
  }
}

/** Tokens are JSON-encoded claims, not real JWTs — enough to round-trip in tests. */
export class FakeTokenService implements TokenService {
  private counter = 0;

  signAccessToken(claims: AccessTokenClaims): string {
    return JSON.stringify({ typ: "access", ...claims });
  }

  verifyAccessToken(token: string): AccessTokenClaims | null {
    try {
      const parsed: unknown = JSON.parse(token);
      if (typeof parsed === "object" && parsed !== null && (parsed as { typ?: string }).typ === "access") {
        return parsed as AccessTokenClaims;
      }
      return null;
    } catch {
      return null;
    }
  }

  signPendingLoginToken(claims: PendingLoginClaims): string {
    return JSON.stringify({ typ: "pending_login", ...claims });
  }

  verifyPendingLoginToken(token: string): PendingLoginClaims | null {
    try {
      const parsed: unknown = JSON.parse(token);
      if (typeof parsed === "object" && parsed !== null && (parsed as { typ?: string }).typ === "pending_login") {
        return parsed as PendingLoginClaims;
      }
      return null;
    } catch {
      return null;
    }
  }

  generateOpaqueToken(): string {
    this.counter += 1;
    return `opaque-${this.counter}`;
  }

  hashOpaqueToken(token: string): string {
    return `hash:${token}`;
  }
}

export class FakeRateLimiter implements RateLimiter {
  private readonly counts = new Map<string, number>();
  blockedKeys = new Set<string>();

  async consume(key: string, policy: RateLimitPolicy, _now: Date): Promise<boolean> {
    if (this.blockedKeys.has(key)) return false;
    const next = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, next);
    return next <= policy.max;
  }

  async reset(key: string): Promise<void> {
    this.counts.delete(key);
  }
}

export class FakeSmsGateway implements SmsGateway {
  readonly sent: Array<{ phone: string; code: string }> = [];
  readonly sentMessages: Array<{ phone: string; message: string }> = [];

  async sendOtp(phone: string, code: string): Promise<void> {
    this.sent.push({ phone, code });
  }

  async send(phone: string, message: string): Promise<void> {
    this.sentMessages.push({ phone, message });
  }
}

export const RATE_LIMIT_EFFECTIVELY_UNLIMITED: RateLimitPolicy = { max: 1_000_000, windowSeconds: 60 };

export function buildStaffAccount(overrides: Partial<StaffAccountProps> & { id: string }): StaffAccount {
  const defaults: StaffAccountProps = {
    id: overrides.id,
    email: `${overrides.id}@queensexport.example`,
    phone: null,
    passwordHash: "hashed:correct-password",
    role: "order_desk" as StaffRole,
    totpSecretEncrypted: null,
    totpEnabled: false,
    backupCodeHashes: [],
    tokenVersion: 1,
    active: true,
    mustReenrollTotp: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };
  return new StaffAccount({ ...defaults, ...overrides });
}

export function fakeIdentityConfig(): import("../identity-config").IdentityConfig {
  return {
    staffRefreshTtlDays: 30,
    customerRefreshTtlDays: 90,
    otpTtlMinutes: 5,
    loginRateLimit: {
      perAccount: RATE_LIMIT_EFFECTIVELY_UNLIMITED,
      perIp: RATE_LIMIT_EFFECTIVELY_UNLIMITED,
    },
    totpRateLimit: RATE_LIMIT_EFFECTIVELY_UNLIMITED,
    otpRequestRateLimit: {
      perPhone: RATE_LIMIT_EFFECTIVELY_UNLIMITED,
      perIp: RATE_LIMIT_EFFECTIVELY_UNLIMITED,
    },
    otpVerifyRateLimit: RATE_LIMIT_EFFECTIVELY_UNLIMITED,
    captchaTtlMinutes: 5,
    captchaRateLimit: { perIp: RATE_LIMIT_EFFECTIVELY_UNLIMITED },
  };
}
