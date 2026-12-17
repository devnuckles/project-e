import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { IDENTITY_TOKENS } from "../identity.tokens";
import { InvalidCredentialsError } from "../domain/identity.errors";
import type { PasswordHasher } from "../domain/ports/password-hasher";
import type { RefreshTokenRepository } from "../domain/ports/refresh-token.repository";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";

export interface ChangeOwnPasswordInput {
  readonly staffAccountId: string;
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly now: Date;
}

/**
 * specs/staff-management.md #7 / specs/auth.md's Edge cases (the gap that
 * mechanism described but never built). Self-service, own account only —
 * staffAccountId always comes from CurrentUser().sub, never a body-supplied
 * id. Wrong current password fails exactly like InvalidCredentialsError
 * already does for login — no new error type, no detail on which part was
 * wrong. #8: an already-deactivated account is treated as not-found, same
 * as role-change/force-totp-reset.
 *
 * On success: password_hash is replaced, token_version is bumped (kills
 * already-issued access tokens immediately) via
 * StaffAccount.withPasswordChanged, and every refresh token for the account
 * is revoked so other active sessions die on their next refresh — the
 * calling device keeps going only because it is about to receive a fresh
 * session from the caller, not because its old one survived.
 */
@Injectable()
export class ChangeOwnPassword {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(IDENTITY_TOKENS.RefreshTokenRepository) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(IDENTITY_TOKENS.PasswordHasher) private readonly passwordHasher: PasswordHasher,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ChangeOwnPasswordInput): Promise<void> {
    const account = await this.staffAccounts.findById(input.staffAccountId);
    if (!account || !account.active) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    const currentOk = await this.passwordHasher.verify(input.currentPassword, account.passwordHash);
    if (!currentOk) {
      throw new InvalidCredentialsError();
    }

    const newHash = await this.passwordHasher.hash(input.newPassword);
    await this.staffAccounts.save(account.withPasswordChanged(newHash));
    await this.refreshTokens.revokeAllForSubject("staff", account.id, input.now);

    await this.auditLog.record({
      actorType: "staff",
      actorId: account.id,
      action: "auth.password_changed",
      entityType: "staff_account",
      entityId: account.id,
      before: null,
      after: null,
    });
  }
}
