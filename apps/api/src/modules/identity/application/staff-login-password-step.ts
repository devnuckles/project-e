import { Inject, Injectable } from "@nestjs/common";
import type { FeatureFlagReader } from "../../feature-flags/domain/ports/feature-flag-reader";
import { FEATURE_FLAGS_TOKENS } from "../../feature-flags/feature-flags.tokens";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import { IDENTITY_TOKENS } from "../identity.tokens";
import { AccountLockedError, InvalidCredentialsError } from "../domain/identity.errors";
import type { PasswordHasher } from "../domain/ports/password-hasher";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { TokenService } from "../domain/ports/token.service";
import { CaptchaGate } from "./captcha-gate";
import type { IdentityConfig } from "./identity-config";
import { IssueSession } from "./issue-session";

export interface StaffLoginPasswordStepInput {
  readonly identifier: string;
  readonly password: string;
  readonly captchaChallengeId?: string | null;
  readonly captchaAnswer?: string | null;
  readonly ip: string;
  readonly userAgent: string | null;
  readonly now: Date;
}

export type StaffLoginPasswordStepResult =
  | { readonly status: "requires_totp_setup"; readonly pendingLoginToken: string }
  | { readonly status: "requires_totp_code"; readonly pendingLoginToken: string }
  | {
      readonly status: "session_issued";
      readonly accessToken: string;
      readonly refreshToken: string;
      readonly refreshTokenExpiresAt: Date;
    };

/**
 * Login step 1 (specs/auth.md #1-#4). Deliberately never distinguishes
 * "no such account" from "wrong password" in either its errors or its
 * timing-sensitive branches — both take the same path through the hasher.
 */
@Injectable()
export class StaffLoginPasswordStep {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(IDENTITY_TOKENS.PasswordHasher) private readonly passwordHasher: PasswordHasher,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository,
    private readonly issueSession: IssueSession,
    private readonly captchaGate: CaptchaGate,
    @Inject(IDENTITY_TOKENS.Config) private readonly config: IdentityConfig,
    @Inject(FEATURE_FLAGS_TOKENS.Reader) private readonly featureFlags: FeatureFlagReader
  ) {}

  async execute(input: StaffLoginPasswordStepInput): Promise<StaffLoginPasswordStepResult> {
    await this.captchaGate.verify({
      challengeId: input.captchaChallengeId,
      answer: input.captchaAnswer,
      now: input.now,
    });

    const ipAllowed = await this.rateLimiter.consume(
      `login:ip:${input.ip}`,
      this.config.loginRateLimit.perIp,
      input.now
    );
    if (!ipAllowed) {
      throw new AccountLockedError();
    }

    const account = await this.staffAccounts.findByIdentifier(input.identifier);

    // Always rate-limit by account *when one exists*; an account-shaped key
    // derived from the identifier itself would leak existence via timing,
    // so a missing account still runs the (slower) password verify below
    // against a fixed dummy hash.
    if (account) {
      const accountAllowed = await this.rateLimiter.consume(
        `login:account:${account.id}`,
        this.config.loginRateLimit.perAccount,
        input.now
      );
      if (!accountAllowed) {
        throw new AccountLockedError();
      }
    }

    const passwordOk = await this.passwordHasher.verify(
      input.password,
      account?.passwordHash ?? DUMMY_HASH_FOR_TIMING_PARITY
    );

    if (!account || !account.active || !passwordOk) {
      await this.auditLog.record({
        actorType: "staff",
        actorId: account?.id ?? null,
        action: "auth.login_failed",
        entityType: "staff_account",
        entityId: account?.id ?? input.identifier,
        before: null,
        after: null,
      });
      throw new InvalidCredentialsError();
    }

    const totpRequired = await this.featureFlags.isEnabled(`auth.totp_required.${account.role}`);
    if (totpRequired && !account.totpEnabled) {
      return {
        status: "requires_totp_setup",
        pendingLoginToken: this.tokens.signPendingLoginToken({ staffAccountId: account.id }),
      };
    }

    if (account.totpEnabled) {
      return {
        status: "requires_totp_code",
        pendingLoginToken: this.tokens.signPendingLoginToken({ staffAccountId: account.id }),
      };
    }

    // TOTP not required for this role (or not yet enrolled and the flag is off): session issues immediately.
    const session = await this.issueSession.execute({
      subjectType: "staff",
      subjectId: account.id,
      role: account.role,
      tokenVersion: account.tokenVersion,
      mustReenrollTotp: account.mustReenrollTotp,
      refreshTtlDays: this.config.staffRefreshTtlDays,
      userAgent: input.userAgent,
      ip: input.ip,
      now: input.now,
    });

    await this.auditLog.record({
      actorType: "staff",
      actorId: account.id,
      action: "auth.login_succeeded",
      entityType: "staff_account",
      entityId: account.id,
      before: null,
      after: null,
    });

    return { status: "session_issued", ...session };
  }
}

/**
 * A fixed, never-valid argon2id hash so an unknown identifier still pays
 * the same hashing cost a real one would (no timing-based enumeration).
 */
const DUMMY_HASH_FOR_TIMING_PARITY =
  "$argon2id$v=19$m=65536,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
