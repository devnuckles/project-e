import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { FeatureDisabledDomainError } from "../../shared/domain/domain-error";
import type { FeatureFlagReader } from "../../feature-flags/domain/ports/feature-flag-reader";
import { FEATURE_FLAGS_TOKENS } from "../../feature-flags/feature-flags.tokens";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import { IDENTITY_TOKENS } from "../identity.tokens";
import { InvalidOtpCodeError } from "../domain/identity.errors";
import type { OtpCodeRepository } from "../domain/ports/otp-code.repository";
import type { SecretHasher } from "../domain/ports/secret-hasher";
import type { IdentityConfig } from "./identity-config";
import { IssueSession } from "./issue-session";

export interface VerifyCustomerOtpInput {
  readonly phone: string;
  readonly code: string;
  readonly ip: string;
  readonly userAgent: string | null;
  readonly now: Date;
}

export interface VerifyCustomerOtpResult {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: Date;
}

/**
 * specs/auth.md #10. R1 has no customer-account table (that's R2), so the
 * phone number itself is the subject identity this token carries — R2's
 * account feature can map it onto a real customer id without changing the
 * token shape.
 */
@Injectable()
export class VerifyCustomerOtp {
  constructor(
    @Inject(IDENTITY_TOKENS.OtpCodeRepository) private readonly otpCodes: OtpCodeRepository,
    @Inject(IDENTITY_TOKENS.SecretHasher) private readonly secretHasher: SecretHasher,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository,
    private readonly issueSession: IssueSession,
    @Inject(IDENTITY_TOKENS.Config) private readonly config: IdentityConfig,
    @Inject(FEATURE_FLAGS_TOKENS.Reader) private readonly featureFlags: FeatureFlagReader
  ) {}

  async execute(input: VerifyCustomerOtpInput): Promise<VerifyCustomerOtpResult> {
    if (!(await this.featureFlags.isEnabled("auth.customer_otp_login"))) {
      throw new FeatureDisabledDomainError("Sign-in by phone code is currently turned off.");
    }

    const allowed = await this.rateLimiter.consume(
      `otp-verify:phone:${input.phone}`,
      this.config.otpVerifyRateLimit,
      input.now
    );
    if (!allowed) {
      throw new InvalidOtpCodeError();
    }

    const active = await this.otpCodes.findActiveByPhone(input.phone);
    const codeOk =
      active !== null && active.isUsable(input.now) && this.secretHasher.verify(input.code, active.codeHash);

    if (!active || !codeOk) {
      throw new InvalidOtpCodeError();
    }

    await this.otpCodes.markConsumed(active.id, input.now);

    const session = await this.issueSession.execute({
      subjectType: "customer",
      subjectId: input.phone,
      role: "customer",
      tokenVersion: 0,
      mustReenrollTotp: false,
      refreshTtlDays: this.config.customerRefreshTtlDays,
      userAgent: input.userAgent,
      ip: input.ip,
      now: input.now,
    });

    await this.auditLog.record({
      actorType: "customer",
      actorId: input.phone,
      action: "auth.login_succeeded",
      entityType: "customer",
      entityId: input.phone,
      before: null,
      after: null,
    });

    return session;
  }
}
