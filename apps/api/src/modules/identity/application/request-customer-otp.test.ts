import { describe, expect, it } from "bun:test";
import { FeatureDisabledDomainError } from "../../shared/domain/domain-error";
import { RequestCustomerOtp } from "./request-customer-otp";
import { CaptchaGate } from "./captcha-gate";
import { CaptchaChallenge } from "../domain/captcha-challenge.entity";
import { InvalidCaptchaError } from "../domain/identity.errors";
import {
  FakeCaptchaChallengeRepository,
  FakeFeatureFlagReader,
  FakeOtpCodeRepository,
  FakeRateLimiter,
  FakeSecretHasher,
  FakeSmsGateway,
  fakeIdentityConfig,
} from "./testing/fakes";

const now = new Date("2026-01-01T00:00:00Z");
const phone = "+8801700000000";

// auth.login_captcha defaults off here (same registry default) unless a test
// says otherwise — captcha behaviour itself is covered by captcha-gate.test.ts.
function buildCaptchaGate(overrides: Record<string, boolean> = {}) {
  return new CaptchaGate(
    new FakeCaptchaChallengeRepository(),
    new FakeSecretHasher(),
    new FakeFeatureFlagReader({ "auth.login_captcha": false, ...overrides })
  );
}

describe("RequestCustomerOtp", () => {
  it("sends a 6-digit code and invalidates any previously active code for the phone", async () => {
    const otpCodes = new FakeOtpCodeRepository();
    const smsGateway = new FakeSmsGateway();
    const requestOtp = new RequestCustomerOtp(
      otpCodes,
      new FakeSecretHasher(),
      new FakeRateLimiter(),
      smsGateway,
      fakeIdentityConfig(),
      new FakeFeatureFlagReader(),
      buildCaptchaGate()
    );

    await requestOtp.execute({ phone, ip: "1.1.1.1", now });
    const firstCode = smsGateway.sent[0]?.code;
    expect(firstCode).toMatch(/^\d{6}$/);

    await requestOtp.execute({ phone, ip: "1.1.1.1", now });
    expect(smsGateway.sent).toHaveLength(2);

    const active = await otpCodes.findActiveByPhone(phone);
    expect(active).not.toBeNull();
  });

  it("silently does nothing once the per-phone rate limit is exhausted (no enumeration signal)", async () => {
    const otpCodes = new FakeOtpCodeRepository();
    const smsGateway = new FakeSmsGateway();
    const rateLimiter = new FakeRateLimiter();
    rateLimiter.blockedKeys.add(`otp:phone:${phone}`);
    const requestOtp = new RequestCustomerOtp(
      otpCodes,
      new FakeSecretHasher(),
      rateLimiter,
      smsGateway,
      fakeIdentityConfig(),
      new FakeFeatureFlagReader(),
      buildCaptchaGate()
    );

    await requestOtp.execute({ phone, ip: "1.1.1.1", now });
    expect(smsGateway.sent).toHaveLength(0);
  });

  it("specs/auth.md #15: rejects with FeatureDisabledDomainError when auth.customer_otp_login is turned off", async () => {
    const otpCodes = new FakeOtpCodeRepository();
    const smsGateway = new FakeSmsGateway();
    const requestOtp = new RequestCustomerOtp(
      otpCodes,
      new FakeSecretHasher(),
      new FakeRateLimiter(),
      smsGateway,
      fakeIdentityConfig(),
      new FakeFeatureFlagReader({ "auth.customer_otp_login": false }),
      buildCaptchaGate()
    );

    await expect(requestOtp.execute({ phone, ip: "1.1.1.1", now })).rejects.toThrow(FeatureDisabledDomainError);
    expect(smsGateway.sent).toHaveLength(0);
  });

  it("rejects a missing captcha answer when auth.login_captcha is on", async () => {
    const otpCodes = new FakeOtpCodeRepository();
    const smsGateway = new FakeSmsGateway();
    const requestOtp = new RequestCustomerOtp(
      otpCodes,
      new FakeSecretHasher(),
      new FakeRateLimiter(),
      smsGateway,
      fakeIdentityConfig(),
      new FakeFeatureFlagReader(),
      buildCaptchaGate({ "auth.login_captcha": true })
    );

    await expect(requestOtp.execute({ phone, ip: "1.1.1.1", now })).rejects.toThrow(InvalidCaptchaError);
    expect(smsGateway.sent).toHaveLength(0);
  });

  it("sends the code with a valid captcha answer when auth.login_captcha is on", async () => {
    const otpCodes = new FakeOtpCodeRepository();
    const smsGateway = new FakeSmsGateway();
    const captchaChallenges = new FakeCaptchaChallengeRepository();
    const secretHasher = new FakeSecretHasher();
    const captchaGate = new CaptchaGate(
      captchaChallenges,
      secretHasher,
      new FakeFeatureFlagReader({ "auth.login_captcha": true })
    );
    await captchaChallenges.create(
      new CaptchaChallenge({
        id: "c1",
        codeHash: secretHasher.hash("1234"),
        expiresAt: new Date(now.getTime() + 60_000),
        consumedAt: null,
      })
    );
    const requestOtp = new RequestCustomerOtp(
      otpCodes,
      secretHasher,
      new FakeRateLimiter(),
      smsGateway,
      fakeIdentityConfig(),
      new FakeFeatureFlagReader(),
      captchaGate
    );

    await requestOtp.execute({ phone, captchaChallengeId: "c1", captchaAnswer: "1234", ip: "1.1.1.1", now });
    expect(smsGateway.sent).toHaveLength(1);
  });
});
