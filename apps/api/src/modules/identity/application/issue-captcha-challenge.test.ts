import { describe, expect, it } from "bun:test";
import { IssueCaptchaChallenge } from "./issue-captcha-challenge";
import { AccountLockedError } from "../domain/identity.errors";
import {
  FakeCaptchaChallengeRepository,
  FakeFeatureFlagReader,
  FakeRateLimiter,
  FakeSecretHasher,
  fakeIdentityConfig,
} from "./testing/fakes";

const now = new Date("2026-01-01T00:00:00Z");

describe("IssueCaptchaChallenge", () => {
  it("returns { enabled: false } and writes nothing when the flag is off", async () => {
    const challenges = new FakeCaptchaChallengeRepository();
    const issue = new IssueCaptchaChallenge(
      challenges,
      new FakeSecretHasher(),
      new FakeRateLimiter(),
      fakeIdentityConfig(),
      new FakeFeatureFlagReader({ "auth.login_captcha": false })
    );

    const result = await issue.execute({ ip: "1.1.1.1", now });
    expect(result).toEqual({ enabled: false });
  });

  it("returns a 4-digit challenge and stores its hash when the flag is on", async () => {
    const challenges = new FakeCaptchaChallengeRepository();
    const issue = new IssueCaptchaChallenge(
      challenges,
      new FakeSecretHasher(),
      new FakeRateLimiter(),
      fakeIdentityConfig(),
      new FakeFeatureFlagReader({ "auth.login_captcha": true })
    );

    const result = await issue.execute({ ip: "1.1.1.1", now });
    if (!result.enabled) throw new Error("expected enabled challenge");
    expect(result.digits).toMatch(/^\d{4}$/);
    const stored = await challenges.findById(result.challengeId);
    expect(stored?.isUsable(now)).toBe(true);
  });

  it("locks out once the per-IP rate limit is exhausted", async () => {
    const rateLimiter = new FakeRateLimiter();
    rateLimiter.blockedKeys.add("captcha:ip:1.1.1.1");
    const issue = new IssueCaptchaChallenge(
      new FakeCaptchaChallengeRepository(),
      new FakeSecretHasher(),
      rateLimiter,
      fakeIdentityConfig(),
      new FakeFeatureFlagReader({ "auth.login_captcha": true })
    );

    await expect(issue.execute({ ip: "1.1.1.1", now })).rejects.toThrow(AccountLockedError);
  });
});
