import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import { IDENTITY_TOKENS } from "../identity.tokens";
import {
  AccountLockedError,
  InvalidPendingLoginError,
  InvalidTotpCodeError,
} from "../domain/identity.errors";
import type { PasswordHasher } from "../domain/ports/password-hasher";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { TokenService } from "../domain/ports/token.service";
import type { TotpService } from "../domain/ports/totp.service";
import type { IdentityConfig } from "./identity-config";
import { IssueSession } from "./issue-session";

export interface StaffLoginTotpStepInput {
  readonly pendingLoginToken: string;
  readonly code: string;
  readonly ip: string;
  readonly userAgent: string | null;
  readonly now: Date;
}

export interface StaffLoginTotpStepResult {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: Date;
  readonly mustReenrollTotp: boolean;
}

/**
 * Login step 2 (specs/auth.md #3, #5's backup-code path, Edge cases'
 * "lost authenticator app", Test case 7). A backup code logs the account
 * in once and flips mustReenrollTotp — the caller (interface layer) is
 * responsible for blocking further action until re-enrollment, via the
 * mustReenrollTotp claim this embeds in the access token.
 */
@Injectable()
export class StaffLoginTotpStep {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService,
    @Inject(IDENTITY_TOKENS.TotpService) private readonly totp: TotpService,
    @Inject(IDENTITY_TOKENS.PasswordHasher) private readonly passwordHasher: PasswordHasher,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository,
    private readonly issueSession: IssueSession,
    @Inject(IDENTITY_TOKENS.Config) private readonly config: IdentityConfig
  ) {}

  async execute(input: StaffLoginTotpStepInput): Promise<StaffLoginTotpStepResult> {
    const pending = this.tokens.verifyPendingLoginToken(input.pendingLoginToken);
    if (!pending) {
      throw new InvalidPendingLoginError();
    }

    const account = await this.staffAccounts.findById(pending.staffAccountId);
    if (!account || !account.active) {
      throw new InvalidPendingLoginError();
    }

    const allowed = await this.rateLimiter.consume(
      `login-totp:account:${account.id}`,
      this.config.totpRateLimit,
      input.now
    );
    if (!allowed) {
      throw new AccountLockedError();
    }

    const { usedBackupCode, remainingBackupCodeHashes } = await this.tryBackupCode(account, input.code);

    const totpOk =
      usedBackupCode ||
      (account.totpSecretEncrypted !== null && this.totp.verify(account.totpSecretEncrypted, input.code));

    if (!totpOk) {
      await this.auditLog.record({
        actorType: "staff",
        actorId: account.id,
        action: "auth.login_failed",
        entityType: "staff_account",
        entityId: account.id,
        before: null,
        after: null,
      });
      throw new InvalidTotpCodeError();
    }

    const updatedAccount = usedBackupCode
      ? account.withBackupCodeConsumed(remainingBackupCodeHashes)
      : account;
    if (usedBackupCode) {
      await this.staffAccounts.save(updatedAccount);
    }

    const session = await this.issueSession.execute({
      subjectType: "staff",
      subjectId: updatedAccount.id,
      role: updatedAccount.role,
      tokenVersion: updatedAccount.tokenVersion,
      mustReenrollTotp: updatedAccount.mustReenrollTotp,
      refreshTtlDays: this.config.staffRefreshTtlDays,
      userAgent: input.userAgent,
      ip: input.ip,
      now: input.now,
    });

    await this.auditLog.record({
      actorType: "staff",
      actorId: updatedAccount.id,
      action: "auth.login_succeeded",
      entityType: "staff_account",
      entityId: updatedAccount.id,
      before: null,
      after: usedBackupCode ? { usedBackupCode: true } : null,
    });

    return { ...session, mustReenrollTotp: updatedAccount.mustReenrollTotp };
  }

  private async tryBackupCode(
    account: { backupCodeHashes: readonly string[] },
    code: string
  ): Promise<{ usedBackupCode: boolean; remainingBackupCodeHashes: readonly string[] }> {
    for (const hash of account.backupCodeHashes) {
      if (await this.passwordHasher.verify(code, hash)) {
        return {
          usedBackupCode: true,
          remainingBackupCodeHashes: account.backupCodeHashes.filter((h) => h !== hash),
        };
      }
    }
    return { usedBackupCode: false, remainingBackupCodeHashes: account.backupCodeHashes };
  }
}
