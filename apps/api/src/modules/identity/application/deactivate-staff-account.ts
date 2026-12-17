import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { StaffAccount } from "../domain/staff-account.entity";

export interface DeactivateStaffAccountInput {
  readonly staffAccountId: string;
  readonly actorId: string;
}

/**
 * specs/staff-management.md #4: sets active=false and bumps token_version
 * (belt-and-suspenders — JwtAuthGuard/RefreshSession already reject an
 * inactive account independently). An Owner cannot deactivate their own
 * account — rejected with a clear, non-enumerating error (the spec's own
 * Edge cases note this isn't an enumeration risk: the caller already knows
 * their own id).
 *
 * Judgment call: unlike role-change/force-totp-reset/password-change,
 * deactivating an account that is already inactive is not one of the
 * "#8 looks like not-found" operations — it's an idempotent toggle, so it
 * is allowed (no-op active=false, still bumps token_version harmlessly).
 */
@Injectable()
export class DeactivateStaffAccount {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: DeactivateStaffAccountInput): Promise<StaffAccount> {
    if (input.staffAccountId === input.actorId) {
      throw new ValidationDomainError("You cannot deactivate your own account.");
    }

    const existing = await this.staffAccounts.findById(input.staffAccountId);
    if (!existing) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    const wasActive = existing.active;
    const updated = await this.staffAccounts.setActive(input.staffAccountId, false, true);
    if (!updated) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "staff.deactivated",
      entityType: "staff_account",
      entityId: updated.id,
      before: { active: wasActive },
      after: { active: updated.active },
    });

    return updated;
  }
}
