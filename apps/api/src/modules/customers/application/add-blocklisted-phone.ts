import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { ConflictDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import { CUSTOMERS_TOKENS } from "../customers.tokens";
import type { BlocklistedPhoneRepository } from "../domain/ports/blocklisted-phone.repository";
import type { BlocklistedPhone } from "../domain/customers.types";
import { normalizeBangladeshiPhone } from "../domain/phone";

export interface AddBlocklistedPhoneCommand {
  readonly phone: string;
  readonly reason: string;
  readonly actorId: string;
}

/** PRD "Customers → Blocklist (R1)": "phone numbers with a reason." */
@Injectable()
export class AddBlocklistedPhone {
  constructor(
    @Inject(CUSTOMERS_TOKENS.BlocklistedPhoneRepository) private readonly blocklist: BlocklistedPhoneRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(command: AddBlocklistedPhoneCommand): Promise<BlocklistedPhone> {
    if (!command.reason.trim()) {
      throw new ValidationDomainError("A reason is required to blocklist a phone number.");
    }
    const phone = normalizeBangladeshiPhone(command.phone);

    const existing = await this.blocklist.findByPhone(phone);
    if (existing) {
      throw new ConflictDomainError("This phone number is already blocklisted.");
    }

    const entry = await this.blocklist.add({ phone, reason: command.reason.trim(), createdBy: command.actorId });

    await this.auditLog.record({
      actorType: "staff",
      actorId: command.actorId,
      action: "customer.phone_blocklisted",
      entityType: "blocklisted_phone",
      entityId: entry.id,
      before: null,
      after: { ...entry },
    });

    return entry;
  }
}
