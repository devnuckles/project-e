import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { StaffRole } from "../domain/identity.types";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { StaffAccount } from "../domain/staff-account.entity";

export interface ChangeStaffRoleInput {
  readonly staffAccountId: string;
  readonly newRole: StaffRole;
  readonly actorId: string;
}

/**
 * specs/staff-management.md #3 and Edge cases: the token_version bump is an
 * atomic `UPDATE ... SET token_version = token_version + 1` done by the
 * repository, not a read-modify-write on this use case's in-app copy — so
 * two concurrent role changes never lose the version bump even if they
 * race on the final role value.
 *
 * #8: acting on a deactivated account fails exactly like acting on a
 * nonexistent id — no distinguishing "exists but inactive" in the response.
 */
@Injectable()
export class ChangeStaffRole {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ChangeStaffRoleInput): Promise<StaffAccount> {
    const existing = await this.staffAccounts.findById(input.staffAccountId);
    if (!existing || !existing.active) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    const oldRole = existing.role;
    const updated = await this.staffAccounts.changeRole(input.staffAccountId, input.newRole);
    if (!updated) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "staff.role_changed",
      entityType: "staff_account",
      entityId: updated.id,
      before: { role: oldRole },
      after: { role: updated.role },
    });

    return updated;
  }
}
