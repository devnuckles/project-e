import { describe, expect, it } from "bun:test";
import { randomUUID } from "node:crypto";
import { VerifyCustomerOtp } from "./verify-customer-otp";
import { IssueSession } from "./issue-session";
import { CustomerOtpCode } from "../domain/customer-otp-code.entity";
import { InvalidOtpCodeError } from "../domain/identity.errors";
import { FeatureDisabledDomainError } from "../../shared/domain/domain-error";
import {
  FakeAuditLogRepository,
  FakeFeatureFlagReader,
  FakeOtpCodeRepository,
  FakeRateLimiter,
  FakeRefreshTokenRepository,
  FakeSecretHasher,
  FakeTokenService,
  fakeIdentityConfig,
} from "./testing/fakes";

const now = new Date("2026-01-01T00:00:00Z");
const phone = "+8801700000000";

function setup(options?: { featureFlags?: FakeFeatureFlagReader }) {
  const otpCodes = new FakeOtpCodeRepository();
  const secretHasher = new FakeSecretHasher();
  const tokens = new FakeTokenService();
  const issueSession = new IssueSession(new FakeRefreshTokenRepository(), tokens);
  const auditLog = new FakeAuditLogRepository();
  const verify = new VerifyCustomerOtp(
    otpCodes,
    secretHasher,
    new FakeRateLimiter(),
    auditLog,
    issueSession,
    fakeIdentityConfig(),
    options?.featureFlags ?? new FakeFeatureFlagReader()
  );
  return { otpCodes, secretHasher, verify, auditLog };
}

describe("VerifyCustomerOtp", () => {
  it("issues a session for the correct, unexpired code and marks it consumed", async () => {
    const { otpCodes, secretHasher, verify, auditLog } = setup();
    await otpCodes.create(
      new CustomerOtpCode({
        id: randomUUID(),
        phone,
        codeHash: secretHasher.hash("123456"),
        expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
        consumedAt: null,
        requestedIp: "1.1.1.1",
      })
    );

    const result = await verify.execute({ phone, code: "123456", ip: "1.1.1.1", userAgent: null, now });
    expect(result.accessToken).toBeTruthy();
    expect(auditLog.entries.at(-1)?.action).toBe("auth.login_succeeded");

    const active = await otpCodes.findActiveByPhone(phone);
    expect(active).toBeNull();
  });

  it("rejects a wrong code", async () => {
    const { otpCodes, secretHasher, verify } = setup();
    await otpCodes.create(
      new CustomerOtpCode({
        id: randomUUID(),
        phone,
        codeHash: secretHasher.hash("123456"),
        expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
        consumedAt: null,
        requestedIp: "1.1.1.1",
      })
    );
    await expect(verify.execute({ phone, code: "000000", ip: "1.1.1.1", userAgent: null, now })).rejects.toThrow(
      InvalidOtpCodeError
    );
  });

  it("rejects an expired code", async () => {
    const { otpCodes, secretHasher, verify } = setup();
    await otpCodes.create(
      new CustomerOtpCode({
        id: randomUUID(),
        phone,
        codeHash: secretHasher.hash("123456"),
        expiresAt: new Date(now.getTime() - 1000),
        consumedAt: null,
        requestedIp: "1.1.1.1",
      })
    );
    await expect(verify.execute({ phone, code: "123456", ip: "1.1.1.1", userAgent: null, now })).rejects.toThrow(
      InvalidOtpCodeError
    );
  });

  it("rejects when no code was ever requested for the phone", async () => {
    const { verify } = setup();
    await expect(verify.execute({ phone, code: "123456", ip: "1.1.1.1", userAgent: null, now })).rejects.toThrow(
      InvalidOtpCodeError
    );
  });

  it("specs/auth.md #15: rejects with FeatureDisabledDomainError when auth.customer_otp_login is turned off", async () => {
    const { verify } = setup({ featureFlags: new FakeFeatureFlagReader({ "auth.customer_otp_login": false }) });
    await expect(verify.execute({ phone, code: "123456", ip: "1.1.1.1", userAgent: null, now })).rejects.toThrow(
      FeatureDisabledDomainError
    );
  });
});
