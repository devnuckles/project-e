import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { StaffAccount } from "../domain/staff-account.entity";

export interface ForceTotpResetInput {
  readonly staffAccountId: string;
  readonly actorId: string;
}

/**
 * specs/staff-management.md #6: clears totp_secret_encrypted/totp_enabled/
 * backup_code_hashes and bumps token_version. The account's next login goes
 * through requires_totp_setup again, identical to a never-enrolled account
 * — reusing specs/auth.md's enrollment flow rather than a second one.
 *
 * #8: a deactivated account is treated as not-found, same as the other two
 * "acts on an existing account" mutations.
 */
@Injectable()
export class ForceTotpReset {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ForceTotpResetInput): Promise<StaffAccount> {
    const existing = await this.staffAccounts.findById(input.staffAccountId);
    if (!existing || !existing.active) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    const wasEnabled = existing.totpEnabled;
    const updated = await this.staffAccounts.resetTotp(input.staffAccountId);
    if (!updated) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "staff.totp_reset_forced",
      entityType: "staff_account",
      entityId: updated.id,
      // Never the secret/backup codes themselves — just the enrollment flags.
      before: { totpEnabled: wasEnabled },
      after: { totpEnabled: updated.totpEnabled },
    });

    return updated;
  }
}
