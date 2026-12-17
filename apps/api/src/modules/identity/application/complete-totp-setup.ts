import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import { IDENTITY_TOKENS } from "../identity.tokens";
import { AccountLockedError, InvalidPendingLoginError } from "../domain/identity.errors";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { TokenService } from "../domain/ports/token.service";
import type { IdentityConfig } from "./identity-config";
import { ConfirmTotpEnrollment } from "./confirm-totp-enrollment";
import { IssueSession } from "./issue-session";

export interface CompleteTotpSetupInput {
  readonly pendingLoginToken: string;
  readonly code: string;
  readonly ip: string;
  readonly userAgent: string | null;
  readonly now: Date;
}

export interface CompleteTotpSetupResult {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: Date;
  readonly mustReenrollTotp: boolean;
}

/**
 * Bug fix: completes the pendingLoginToken-based enrollment flow started by
 * StartTotpSetup. specs/auth.md Test case 1 requires that confirming the
 * one enrollment code ends in an actual session, not just a confirmation —
 * this account never had one yet, unlike the existing authenticated
 * confirm flow (used by staff opting in after they already have a
 * session), so this is the one orchestrating step that issues tokens.
 *
 * Reuses ConfirmTotpEnrollment's core logic as-is (code verification,
 * persisting totpEnabled/mustReenrollTotp, and its existing
 * auth.totp_enrolled audit entry — not duplicated here) and then issues the
 * real session exactly the way staff-login-totp-step.ts does.
 *
 * Resolution failures (bad/expired pendingLoginToken, inactive account, or
 * an account that already finished enrollment) all fail with the same
 * InvalidPendingLoginError as StartTotpSetup/staff-login-totp-step.ts, for
 * the same no-enumeration reason. A wrong TOTP code still surfaces as
 * InvalidTotpCodeError via ConfirmTotpEnrollment — that is an existing,
 * unrelated error path (not pendingLoginToken validity) and is left as-is.
 */
@Injectable()
export class CompleteTotpSetup {
  constructor(
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService,
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository,
    private readonly confirmTotpEnrollment: ConfirmTotpEnrollment,
    private readonly issueSession: IssueSession,
    @Inject(IDENTITY_TOKENS.Config) private readonly config: IdentityConfig
  ) {}

  async execute(input: CompleteTotpSetupInput): Promise<CompleteTotpSetupResult> {
    const pending = this.tokens.verifyPendingLoginToken(input.pendingLoginToken);
    if (!pending) {
      throw new InvalidPendingLoginError();
    }

    const account = await this.staffAccounts.findById(pending.staffAccountId);
    if (!account || !account.active || account.totpEnabled) {
      throw new InvalidPendingLoginError();
    }

    // Same code-guessing budget as login step 2 (specs/auth.md #9) — a
    // pendingLoginToken holder here is in exactly the same position as one
    // mid-way through POST /auth/staff/login/totp.
    const allowed = await this.rateLimiter.consume(
      `totp-setup-confirm:account:${account.id}`,
      this.config.totpRateLimit,
      input.now
    );
    if (!allowed) {
      throw new AccountLockedError();
    }

    await this.confirmTotpEnrollment.execute({ staffAccountId: account.id, code: input.code });

    const confirmedAccount = await this.staffAccounts.findById(account.id);
    if (!confirmedAccount) {
      throw new InvalidPendingLoginError();
    }

    const session = await this.issueSession.execute({
      subjectType: "staff",
      subjectId: confirmedAccount.id,
      role: confirmedAccount.role,
      tokenVersion: confirmedAccount.tokenVersion,
      mustReenrollTotp: confirmedAccount.mustReenrollTotp,
      refreshTtlDays: this.config.staffRefreshTtlDays,
      userAgent: input.userAgent,
      ip: input.ip,
      now: input.now,
    });

    await this.auditLog.record({
      actorType: "staff",
      actorId: confirmedAccount.id,
      action: "auth.login_succeeded",
      entityType: "staff_account",
      entityId: confirmedAccount.id,
      before: null,
      after: { completedFirstTotpEnrollment: true },
    });

    return { ...session, mustReenrollTotp: confirmedAccount.mustReenrollTotp };
  }
}
