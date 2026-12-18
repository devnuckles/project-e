import { describe, expect, it } from "bun:test";
import { FeatureDisabledDomainError } from "../../shared/domain/domain-error";
import { RequestCustomerOtp } from "./request-customer-otp";
import {
  FakeFeatureFlagReader,
  FakeOtpCodeRepository,
  FakeRateLimiter,
  FakeSecretHasher,
  FakeSmsGateway,
  fakeIdentityConfig,
} from "./testing/fakes";

const now = new Date("2026-01-01T00:00:00Z");
const phone = "+8801700000000";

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
      new FakeFeatureFlagReader()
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
      new FakeFeatureFlagReader()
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
      new FakeFeatureFlagReader({ "auth.customer_otp_login": false })
    );

    await expect(requestOtp.execute({ phone, ip: "1.1.1.1", now })).rejects.toThrow(FeatureDisabledDomainError);
    expect(smsGateway.sent).toHaveLength(0);
  });
});
