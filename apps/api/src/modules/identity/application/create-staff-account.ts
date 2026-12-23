import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { StaffRole } from "../domain/identity.types";
import type { PasswordHasher } from "../domain/ports/password-hasher";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import { StaffAccount } from "../domain/staff-account.entity";

export interface CreateStaffAccountInput {
  readonly email: string | null;
  readonly phone: string | null;
  readonly role: StaffRole;
  readonly temporaryPassword: string;
  readonly actorId: string;
}

/**
 * specs/staff-management.md #1. Owner sets the temporary password directly
 * (no email/SMS delivery infra for staff onboarding in R1) and relays it out
 * of band. The account starts active, with no TOTP enrolled — first login
 * goes through the same requires_totp_setup flow specs/auth.md already
 * built if the Owner has turned on the auth.totp_required.<role> flag for
 * this role.
 *
 * "At least one of email/phone" is enforced by the DTO (mirroring the DB's
 * staff_accounts_identifier_chk) and, as a last line of defense, by the DB
 * constraint itself — not re-validated differently here.
 */
@Injectable()
export class CreateStaffAccount {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(IDENTITY_TOKENS.PasswordHasher) private readonly passwordHasher: PasswordHasher,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: CreateStaffAccountInput): Promise<StaffAccount> {
    const passwordHash = await this.passwordHasher.hash(input.temporaryPassword);

    const account = new StaffAccount({
      id: randomUUID(),
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: input.role,
      totpSecretEncrypted: null,
      totpEnabled: false,
      backupCodeHashes: [],
      tokenVersion: 1,
      active: true,
      mustReenrollTotp: false,
      createdAt: new Date(),
    });

    await this.staffAccounts.insert(account);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "staff.account_created",
      entityType: "staff_account",
      entityId: account.id,
      before: null,
      after: { email: account.email, phone: account.phone, role: account.role, active: account.active },
    });

    return account;
  }
}
