import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { ChangeOwnPassword } from "../application/change-own-password";
import { CompleteTotpSetup } from "../application/complete-totp-setup";
import { ConfirmTotpEnrollment } from "../application/confirm-totp-enrollment";
import { EnrollTotp } from "../application/enroll-totp";
import { IssueCaptchaChallenge } from "../application/issue-captcha-challenge";
import { Logout } from "../application/logout";
import { RefreshSession } from "../application/refresh-session";
import { RequestCustomerOtp } from "../application/request-customer-otp";
import { StaffLoginPasswordStep } from "../application/staff-login-password-step";
import { StaffLoginTotpStep } from "../application/staff-login-totp-step";
import { StartTotpSetup } from "../application/start-totp-setup";
import { VerifyCustomerOtp } from "../application/verify-customer-otp";
import { CaptchaChallengeResponseDto } from "./dto/captcha-challenge.dto";
import { RequestCustomerOtpDto, VerifyCustomerOtpDto } from "./dto/customer-otp.dto";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { StaffLoginDto, StaffLoginTotpDto } from "./dto/staff-login.dto";
import { CompleteTotpSetupDto, ConfirmTotpDto, StartTotpSetupDto } from "./dto/totp.dto";
import { clearSessionCookies, REFRESH_TOKEN_COOKIE, setSessionCookies } from "./cookies";
import { AllowMustReenrollTotp } from "./guards/allow-must-reenroll-totp.decorator";
import { CsrfGuard } from "./guards/csrf.guard";
import { CurrentUser } from "./guards/current-user.decorator";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import type { AccessTokenClaims } from "../domain/ports/token.service";

@ApiTags("auth")
@Controller("auth")
export class IdentityController {
  constructor(
    private readonly staffLoginPasswordStep: StaffLoginPasswordStep,
    private readonly staffLoginTotpStep: StaffLoginTotpStep,
    private readonly enrollTotp: EnrollTotp,
    private readonly confirmTotpEnrollment: ConfirmTotpEnrollment,
    private readonly startTotpSetup: StartTotpSetup,
    private readonly completeTotpSetup: CompleteTotpSetup,
    private readonly requestCustomerOtp: RequestCustomerOtp,
    private readonly verifyCustomerOtp: VerifyCustomerOtp,
    private readonly refreshSession: RefreshSession,
    private readonly logout: Logout,
    private readonly changeOwnPassword: ChangeOwnPassword,
    private readonly issueCaptchaChallenge: IssueCaptchaChallenge
  ) {}

  @Post("captcha/challenge")
  @ApiOperation({
    summary:
      "Fetch (or learn there's no need for) a login captcha. { enabled: false } when auth.login_captcha is off — neither frontend renders anything in that case.",
  })
  async captchaChallenge(@Req() req: Request): Promise<CaptchaChallengeResponseDto> {
    return this.issueCaptchaChallenge.execute({ ip: clientIp(req), now: new Date() });
  }

  @Post("staff/login")
  @ApiOperation({ summary: "Step 1: password check" })
  async staffLogin(
    @Body() dto: StaffLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ): Promise<{ status: string; pendingLoginToken?: string; accessToken?: string }> {
    const result = await this.staffLoginPasswordStep.execute({
      identifier: dto.identifier,
      password: dto.password,
      captchaChallengeId: dto.captchaChallengeId,
      captchaAnswer: dto.captchaAnswer,
      ip: clientIp(req),
      userAgent: req.headers["user-agent"] ?? null,
      now: new Date(),
    });

    if (result.status === "session_issued") {
      setSessionCookies(res, result.refreshToken, result.refreshTokenExpiresAt);
      return { status: result.status, accessToken: result.accessToken };
    }
    return result;
  }

  @Post("staff/login/totp")
  @ApiOperation({ summary: "Step 2: TOTP (or backup code) check, issues tokens" })
  async staffLoginTotp(
    @Body() dto: StaffLoginTotpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ): Promise<{ accessToken: string; mustReenrollTotp: boolean }> {
    const result = await this.staffLoginTotpStep.execute({
      pendingLoginToken: dto.pendingLoginToken,
      code: dto.code,
      ip: clientIp(req),
      userAgent: req.headers["user-agent"] ?? null,
      now: new Date(),
    });

    setSessionCookies(res, result.refreshToken, result.refreshTokenExpiresAt);
    return { accessToken: result.accessToken, mustReenrollTotp: result.mustReenrollTotp };
  }

  @Post("staff/totp/enroll")
  @UseGuards(JwtAuthGuard)
  @AllowMustReenrollTotp()
  @ApiOperation({ summary: "Generate TOTP secret + backup codes for the authenticated staff account" })
  async enroll(
    @CurrentUser() user: AccessTokenClaims
  ): Promise<{ otpauthUri: string; backupCodes: readonly string[] }> {
    return this.enrollTotp.execute({ staffAccountId: user.sub, accountLabel: user.sub });
  }

  @Post("staff/totp/confirm")
  @UseGuards(JwtAuthGuard)
  @AllowMustReenrollTotp()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Confirm enrollment with one valid code" })
  async confirm(@CurrentUser() user: AccessTokenClaims, @Body() dto: ConfirmTotpDto): Promise<void> {
    await this.confirmTotpEnrollment.execute({ staffAccountId: user.sub, code: dto.code });
  }

  @Post("staff/totp/setup/start")
  @ApiOperation({
    summary:
      "First-time enrollment, step A: generate TOTP secret + backup codes for a pending login with no TOTP enrolled yet",
  })
  async startSetup(
    @Body() dto: StartTotpSetupDto
  ): Promise<{ otpauthUri: string; backupCodes: readonly string[] }> {
    return this.startTotpSetup.execute({ pendingLoginToken: dto.pendingLoginToken });
  }

  @Post("staff/totp/setup/confirm")
  @ApiOperation({
    summary: "First-time enrollment, step B: confirm one code, issues the real session (specs/auth.md Test case 1)",
  })
  async completeSetup(
    @Body() dto: CompleteTotpSetupDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ): Promise<{ accessToken: string; mustReenrollTotp: boolean }> {
    const result = await this.completeTotpSetup.execute({
      pendingLoginToken: dto.pendingLoginToken,
      code: dto.code,
      ip: clientIp(req),
      userAgent: req.headers["user-agent"] ?? null,
      now: new Date(),
    });
    setSessionCookies(res, result.refreshToken, result.refreshTokenExpiresAt);
    return { accessToken: result.accessToken, mustReenrollTotp: result.mustReenrollTotp };
  }

  @Post("customer/otp/request")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Send a 6-digit OTP via SMS" })
  async requestOtp(@Body() dto: RequestCustomerOtpDto, @Req() req: Request): Promise<void> {
    await this.requestCustomerOtp.execute({
      phone: dto.phone,
      captchaChallengeId: dto.captchaChallengeId,
      captchaAnswer: dto.captchaAnswer,
      ip: clientIp(req),
      now: new Date(),
    });
  }

  @Post("customer/otp/verify")
  @ApiOperation({ summary: "Verify OTP, issues tokens" })
  async verifyOtp(
    @Body() dto: VerifyCustomerOtpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ): Promise<{ accessToken: string }> {
    const result = await this.verifyCustomerOtp.execute({
      phone: dto.phone,
      code: dto.code,
      ip: clientIp(req),
      userAgent: req.headers["user-agent"] ?? null,
      now: new Date(),
    });
    setSessionCookies(res, result.refreshToken, result.refreshTokenExpiresAt);
    return { accessToken: result.accessToken };
  }

  @Post("refresh")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Rotate refresh token, issue new access token" })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ accessToken: string }> {
    const refreshToken = readRefreshTokenCookie(req);
    const result = await this.refreshSession.execute({
      refreshToken,
      ip: clientIp(req),
      userAgent: req.headers["user-agent"] ?? null,
      now: new Date(),
    });
    setSessionCookies(res, result.refreshToken, result.refreshTokenExpiresAt);
    return { accessToken: result.accessToken };
  }

  @Post("change-password")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Self-service password change (specs/staff-management.md #7) — own account only, revokes all sessions",
  })
  async changePassword(@CurrentUser() user: AccessTokenClaims, @Body() dto: ChangePasswordDto): Promise<void> {
    await this.changeOwnPassword.execute({
      staffAccountId: user.sub,
      currentPassword: dto.currentPassword,
      newPassword: dto.newPassword,
      now: new Date(),
    });
  }

  @Post("logout")
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Revoke current refresh token" })
  async signOut(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const refreshToken = readRefreshTokenCookie(req, { optional: true });
    if (refreshToken) {
      await this.logout.execute({ refreshToken, now: new Date() });
    }
    clearSessionCookies(res);
  }
}

function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

function readRefreshTokenCookie(req: Request, opts: { optional: true }): string | undefined;
function readRefreshTokenCookie(req: Request): string;
function readRefreshTokenCookie(req: Request, opts?: { optional: true }): string | undefined {
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  const token = cookies?.[REFRESH_TOKEN_COOKIE];
  if (!token && !opts?.optional) {
    throw new UnauthorizedException("Missing refresh token.");
  }
  return token;
}
