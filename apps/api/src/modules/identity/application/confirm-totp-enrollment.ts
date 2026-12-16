import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { IDENTITY_TOKENS } from "../identity.tokens";
import { InvalidTotpCodeError } from "../domain/identity.errors";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { TotpService } from "../domain/ports/totp.service";

export interface ConfirmTotpEnrollmentInput {
  readonly staffAccountId: string;
  readonly code: string;
}

/** specs/auth.md #5: enrollment only becomes active once one real code is proven. */
@Injectable()
export class ConfirmTotpEnrollment {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(IDENTITY_TOKENS.TotpService) private readonly totp: TotpService,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ConfirmTotpEnrollmentInput): Promise<void> {
    const account = await this.staffAccounts.findById(input.staffAccountId);
    if (!account) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    if (!account.totpSecretEncrypted || !this.totp.verify(account.totpSecretEncrypted, input.code)) {
      throw new InvalidTotpCodeError();
    }

    await this.staffAccounts.save(account.withTotpConfirmed());

    await this.auditLog.record({
      actorType: "staff",
      actorId: account.id,
      action: "auth.totp_enrolled",
      entityType: "staff_account",
      entityId: account.id,
      before: null,
      after: null,
    });
  }
}
