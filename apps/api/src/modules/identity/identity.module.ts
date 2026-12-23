import { forwardRef, Module, type Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { FeatureFlagsModule } from "../feature-flags/feature-flags.module";
import { CaptchaGate } from "./application/captcha-gate";
import { ChangeOwnPassword } from "./application/change-own-password";
import { ChangeStaffRole } from "./application/change-staff-role";
import { CompleteTotpSetup } from "./application/complete-totp-setup";
import { ConfirmTotpEnrollment } from "./application/confirm-totp-enrollment";
import { CreateStaffAccount } from "./application/create-staff-account";
import { DeactivateStaffAccount } from "./application/deactivate-staff-account";
import { EnrollTotp } from "./application/enroll-totp";
import { ForceTotpReset } from "./application/force-totp-reset";
import type { IdentityConfig } from "./application/identity-config";
import { IssueCaptchaChallenge } from "./application/issue-captcha-challenge";
import { IssueSession } from "./application/issue-session";
import { ListStaffAccounts } from "./application/list-staff-accounts";
import { Logout } from "./application/logout";
import { ReactivateStaffAccount } from "./application/reactivate-staff-account";
import { RefreshSession } from "./application/refresh-session";
import { RequestCustomerOtp } from "./application/request-customer-otp";
import { StaffLoginPasswordStep } from "./application/staff-login-password-step";
import { StaffLoginTotpStep } from "./application/staff-login-totp-step";
import { StartTotpSetup } from "./application/start-totp-setup";
import { VerifyCustomerOtp } from "./application/verify-customer-otp";
import { BunPasswordHasher } from "./infrastructure/bun-password-hasher";
import { HmacSecretHasher } from "./infrastructure/hmac-secret-hasher";
import { LoggingSmsGateway } from "./infrastructure/logging-sms-gateway";
import { NestJwtTokenService } from "./infrastructure/nest-jwt-token.service";
import { OtplibTotpService } from "./infrastructure/otplib-totp.service";
import { PgCaptchaChallengeRepository } from "./infrastructure/pg-captcha-challenge.repository";
import { PgOtpCodeRepository } from "./infrastructure/pg-otp-code.repository";
import { PgRefreshTokenRepository } from "./infrastructure/pg-refresh-token.repository";
import { PgStaffAccountRepository } from "./infrastructure/pg-staff-account.repository";
import { IDENTITY_TOKENS } from "./identity.tokens";
import { IdentityController } from "./interface/identity.controller";
import { JwtAuthGuard } from "./interface/guards/jwt-auth.guard";
import { RolesGuard } from "./interface/guards/roles.guard";
import { StaffManagementController } from "./interface/staff-management.controller";

const identityConfigProvider: Provider = {
  provide: IDENTITY_TOKENS.Config,
  inject: [ConfigService],
  useFactory: (config: ConfigService): IdentityConfig => ({
    staffRefreshTtlDays: Number(config.get("STAFF_REFRESH_TOKEN_TTL_DAYS", "30")),
    customerRefreshTtlDays: Number(config.get("CUSTOMER_REFRESH_TOKEN_TTL_DAYS", "90")),
    otpTtlMinutes: Number(config.get("CUSTOMER_OTP_TTL_MINUTES", "5")),
    loginRateLimit: {
      perAccount: {
        max: Number(config.get("LOGIN_RATE_LIMIT_MAX_ATTEMPTS", "5")),
        windowSeconds: Number(config.get("LOGIN_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
      perIp: {
        max: Number(config.get("LOGIN_RATE_LIMIT_MAX_ATTEMPTS", "5")),
        windowSeconds: Number(config.get("LOGIN_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
    },
    totpRateLimit: {
      max: Number(config.get("TOTP_RATE_LIMIT_MAX_ATTEMPTS", "5")),
      windowSeconds: Number(config.get("TOTP_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
    },
    otpRequestRateLimit: {
      perPhone: {
        max: Number(config.get("OTP_RATE_LIMIT_MAX_ATTEMPTS", "5")),
        windowSeconds: Number(config.get("OTP_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
      perIp: {
        max: Number(config.get("OTP_RATE_LIMIT_MAX_ATTEMPTS", "5")),
        windowSeconds: Number(config.get("OTP_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
    },
    otpVerifyRateLimit: {
      max: Number(config.get("OTP_RATE_LIMIT_MAX_ATTEMPTS", "5")),
      windowSeconds: Number(config.get("OTP_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
    },
    captchaTtlMinutes: Number(config.get("CAPTCHA_TTL_MINUTES", "5")),
    captchaRateLimit: {
      perIp: {
        max: Number(config.get("CAPTCHA_RATE_LIMIT_MAX_ATTEMPTS", "20")),
        windowSeconds: Number(config.get("CAPTCHA_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
    },
  }),
};

/**
 * Identity bounded context (specs/auth.md). Ports are bound to adapters
 * here — nowhere else in the module imports a concrete infrastructure
 * class directly. RateLimiter is bound once in SharedModule (it's not
 * Identity-specific — Ordering's checkout rate limits use the same port)
 * and injected here via the shared RATE_LIMITER token.
 */
@Module({
  imports: [
    JwtModule.register({}), // secrets/expiry are passed per-call by NestJwtTokenService
    forwardRef(() => FeatureFlagsModule),
  ],
  controllers: [IdentityController, StaffManagementController],
  providers: [
    identityConfigProvider,
    { provide: IDENTITY_TOKENS.StaffAccountRepository, useClass: PgStaffAccountRepository },
    { provide: IDENTITY_TOKENS.RefreshTokenRepository, useClass: PgRefreshTokenRepository },
    { provide: IDENTITY_TOKENS.OtpCodeRepository, useClass: PgOtpCodeRepository },
    { provide: IDENTITY_TOKENS.CaptchaChallengeRepository, useClass: PgCaptchaChallengeRepository },
    { provide: IDENTITY_TOKENS.PasswordHasher, useClass: BunPasswordHasher },
    { provide: IDENTITY_TOKENS.SecretHasher, useClass: HmacSecretHasher },
    { provide: IDENTITY_TOKENS.TotpService, useClass: OtplibTotpService },
    { provide: IDENTITY_TOKENS.TokenService, useClass: NestJwtTokenService },
    { provide: IDENTITY_TOKENS.SmsGateway, useClass: LoggingSmsGateway },
    IssueSession,
    CaptchaGate,
    IssueCaptchaChallenge,
    StaffLoginPasswordStep,
    StaffLoginTotpStep,
    EnrollTotp,
    ConfirmTotpEnrollment,
    StartTotpSetup,
    CompleteTotpSetup,
    RequestCustomerOtp,
    VerifyCustomerOtp,
    RefreshSession,
    Logout,
    ChangeOwnPassword,
    CreateStaffAccount,
    ListStaffAccounts,
    ChangeStaffRole,
    DeactivateStaffAccount,
    ReactivateStaffAccount,
    ForceTotpReset,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [
    JwtAuthGuard,
    RolesGuard,
    IDENTITY_TOKENS.TokenService,
    IDENTITY_TOKENS.StaffAccountRepository,
    IDENTITY_TOKENS.SmsGateway,
  ],
})
export class IdentityModule {}
