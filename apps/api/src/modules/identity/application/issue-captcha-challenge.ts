import { randomInt, randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { FeatureFlagReader } from "../../feature-flags/domain/ports/feature-flag-reader";
import { FEATURE_FLAGS_TOKENS } from "../../feature-flags/feature-flags.tokens";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import { CaptchaChallenge } from "../domain/captcha-challenge.entity";
import { AccountLockedError } from "../domain/identity.errors";
import type { CaptchaChallengeRepository } from "../domain/ports/captcha-challenge.repository";
import type { SecretHasher } from "../domain/ports/secret-hasher";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { IdentityConfig } from "./identity-config";

export interface IssueCaptchaChallengeInput {
  readonly ip: string;
  readonly now: Date;
}

export type IssueCaptchaChallengeResult =
  | { readonly enabled: false }
  | { readonly enabled: true; readonly challengeId: string; readonly digits: string };

/**
 * A plain 4-digit code shown and re-typed in the frontend — a bot-friction
 * gate layered on top of the existing per-IP/per-account rate limits, not a
 * replacement for them. Deliberately not a distorted/rendered image captcha:
 * same no-native-image-library reasoning as MediaStorage's doc comment.
 * Gated by `auth.login_captcha`: when off, every caller gets `enabled: false`
 * and neither frontend ever renders anything.
 */
@Injectable()
export class IssueCaptchaChallenge {
  constructor(
    @Inject(IDENTITY_TOKENS.CaptchaChallengeRepository) private readonly challenges: CaptchaChallengeRepository,
    @Inject(IDENTITY_TOKENS.SecretHasher) private readonly secretHasher: SecretHasher,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(IDENTITY_TOKENS.Config) private readonly config: IdentityConfig,
    @Inject(FEATURE_FLAGS_TOKENS.Reader) private readonly featureFlags: FeatureFlagReader
  ) {}

  async execute(input: IssueCaptchaChallengeInput): Promise<IssueCaptchaChallengeResult> {
    if (!(await this.featureFlags.isEnabled("auth.login_captcha"))) {
      return { enabled: false };
    }

    const allowed = await this.rateLimiter.consume(
      `captcha:ip:${input.ip}`,
      this.config.captchaRateLimit.perIp,
      input.now
    );
    if (!allowed) {
      throw new AccountLockedError();
    }

    const digits = generateFourDigitCode();
    const id = randomUUID();
    await this.challenges.create(
      new CaptchaChallenge({
        id,
        codeHash: this.secretHasher.hash(digits),
        expiresAt: new Date(input.now.getTime() + this.config.captchaTtlMinutes * 60 * 1000),
        consumedAt: null,
      })
    );

    return { enabled: true, challengeId: id, digits };
  }
}

function generateFourDigitCode(): string {
  return randomInt(0, 10_000).toString().padStart(4, "0");
}
