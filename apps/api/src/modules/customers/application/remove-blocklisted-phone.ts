import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CUSTOMERS_TOKENS } from "../customers.tokens";
import type { BlocklistedPhoneRepository } from "../domain/ports/blocklisted-phone.repository";
import { normalizeBangladeshiPhone } from "../domain/phone";

export interface RemoveBlocklistedPhoneCommand {
  readonly phone: string;
  readonly actorId: string;
}

@Injectable()
export class RemoveBlocklistedPhone {
  constructor(
    @Inject(CUSTOMERS_TOKENS.BlocklistedPhoneRepository) private readonly blocklist: BlocklistedPhoneRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(command: RemoveBlocklistedPhoneCommand): Promise<void> {
    const phone = normalizeBangladeshiPhone(command.phone);
    const existing = await this.blocklist.findByPhone(phone);
    if (!existing) {
      throw new NotFoundDomainError("That phone number isn't blocklisted.");
    }

    await this.blocklist.remove(phone);

    await this.auditLog.record({
      actorType: "staff",
      actorId: command.actorId,
      action: "customer.phone_unblocked",
      entityType: "blocklisted_phone",
      entityId: existing.id,
      before: { ...existing },
      after: null,
    });
  }
}
