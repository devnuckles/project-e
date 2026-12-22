import { randomInt, randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { FeatureDisabledDomainError } from "../../shared/domain/domain-error";
import type { FeatureFlagReader } from "../../feature-flags/domain/ports/feature-flag-reader";
import { FEATURE_FLAGS_TOKENS } from "../../feature-flags/feature-flags.tokens";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import type { OtpCodeRepository } from "../domain/ports/otp-code.repository";
import type { SecretHasher } from "../domain/ports/secret-hasher";
import type { SmsGateway } from "../domain/ports/sms-gateway";
import { CustomerOtpCode } from "../domain/customer-otp-code.entity";
import { CaptchaGate } from "./captcha-gate";
import type { IdentityConfig } from "./identity-config";

export interface RequestCustomerOtpInput {
  readonly phone: string;
  readonly captchaChallengeId?: string | null;
  readonly captchaAnswer?: string | null;
  readonly ip: string;
  readonly now: Date;
}

/**
 * specs/auth.md #10 and its Edge cases' OTP-flood handling. Always
 * completes the same way regardless of rate-limit outcome from the
 * caller's point of view — the controller maps both "sent" and
 * "rate-limited" to an identical generic response (no enumeration, no
 * signal about how many attempts remain).
 */
@Injectable()
export class RequestCustomerOtp {
  constructor(
    @Inject(IDENTITY_TOKENS.OtpCodeRepository) private readonly otpCodes: OtpCodeRepository,
    @Inject(IDENTITY_TOKENS.SecretHasher) private readonly secretHasher: SecretHasher,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(IDENTITY_TOKENS.SmsGateway) private readonly smsGateway: SmsGateway,
    @Inject(IDENTITY_TOKENS.Config) private readonly config: IdentityConfig,
    @Inject(FEATURE_FLAGS_TOKENS.Reader) private readonly featureFlags: FeatureFlagReader,
    private readonly captchaGate: CaptchaGate
  ) {}

  async execute(input: RequestCustomerOtpInput): Promise<void> {
    if (!(await this.featureFlags.isEnabled("auth.customer_otp_login"))) {
      throw new FeatureDisabledDomainError("Sign-in by phone code is currently turned off.");
    }

    await this.captchaGate.verify({
      challengeId: input.captchaChallengeId,
      answer: input.captchaAnswer,
      now: input.now,
    });

    const phoneAllowed = await this.rateLimiter.consume(
      `otp:phone:${input.phone}`,
      this.config.otpRequestRateLimit.perPhone,
      input.now
    );
    const ipAllowed = await this.rateLimiter.consume(
      `otp:ip:${input.ip}`,
      this.config.otpRequestRateLimit.perIp,
      input.now
    );
    if (!phoneAllowed || !ipAllowed) {
      return;
    }

    await this.otpCodes.invalidateActiveForPhone(input.phone, input.now);

    const code = generateSixDigitCode();
    await this.otpCodes.create(
      new CustomerOtpCode({
        id: randomUUID(),
        phone: input.phone,
        codeHash: this.secretHasher.hash(code),
        expiresAt: new Date(input.now.getTime() + this.config.otpTtlMinutes * 60 * 1000),
        consumedAt: null,
        requestedIp: input.ip,
      })
    );

    await this.smsGateway.sendOtp(input.phone, code);
  }
}

function generateSixDigitCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}
