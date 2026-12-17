import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { StaffAccount } from "../domain/staff-account.entity";

export interface ReactivateStaffAccountInput {
  readonly staffAccountId: string;
  readonly actorId: string;
}

/**
 * specs/staff-management.md #5: sets active=true, no token_version bump
 * (reactivating doesn't need to kill sessions — there shouldn't be any live
 * ones for a deactivated account anyway). Role and TOTP enrollment are left
 * untouched — reactivating is not the same as resetting 2FA.
 */
@Injectable()
export class ReactivateStaffAccount {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ReactivateStaffAccountInput): Promise<StaffAccount> {
    const existing = await this.staffAccounts.findById(input.staffAccountId);
    if (!existing) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    const wasActive = existing.active;
    const updated = await this.staffAccounts.setActive(input.staffAccountId, true, false);
    if (!updated) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "staff.reactivated",
      entityType: "staff_account",
      entityId: updated.id,
      before: { active: wasActive },
      after: { active: updated.active },
    });

    return updated;
  }
}
