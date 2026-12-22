import { Inject, Injectable } from "@nestjs/common";
import type { FeatureFlagReader } from "../../feature-flags/domain/ports/feature-flag-reader";
import { FEATURE_FLAGS_TOKENS } from "../../feature-flags/feature-flags.tokens";
import { InvalidCaptchaError } from "../domain/identity.errors";
import type { CaptchaChallengeRepository } from "../domain/ports/captcha-challenge.repository";
import type { SecretHasher } from "../domain/ports/secret-hasher";
import { IDENTITY_TOKENS } from "../identity.tokens";

export interface CaptchaGateInput {
  readonly challengeId?: string | null;
  readonly answer?: string | null;
  readonly now: Date;
}

/**
 * Shared by StaffLoginPasswordStep and RequestCustomerOtp. A no-op (never
 * touches the repository, never throws) when `auth.login_captcha` is off —
 * callers don't branch on the flag themselves, which is what makes the flag
 * "automatic" from the API's point of view: flip it off and every existing
 * caller behaves exactly as it did before this feature existed.
 */
@Injectable()
export class CaptchaGate {
  constructor(
    @Inject(IDENTITY_TOKENS.CaptchaChallengeRepository) private readonly challenges: CaptchaChallengeRepository,
    @Inject(IDENTITY_TOKENS.SecretHasher) private readonly secretHasher: SecretHasher,
    @Inject(FEATURE_FLAGS_TOKENS.Reader) private readonly featureFlags: FeatureFlagReader
  ) {}

  async verify(input: CaptchaGateInput): Promise<void> {
    if (!(await this.featureFlags.isEnabled("auth.login_captcha"))) {
      return;
    }

    if (!input.challengeId || !input.answer) {
      throw new InvalidCaptchaError();
    }

    const challenge = await this.challenges.findById(input.challengeId);
    if (!challenge || !challenge.isUsable(input.now) || !this.secretHasher.verify(input.answer, challenge.codeHash)) {
      throw new InvalidCaptchaError();
    }

    await this.challenges.markConsumed(challenge.id, input.now);
  }
}
