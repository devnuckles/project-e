import type { CaptchaChallenge } from "../captcha-challenge.entity";

export interface CaptchaChallengeRepository {
  create(challenge: CaptchaChallenge): Promise<void>;
  findById(id: string): Promise<CaptchaChallenge | null>;
  markConsumed(id: string, now: Date): Promise<void>;
}
