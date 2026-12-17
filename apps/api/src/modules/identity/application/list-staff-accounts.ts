import { Inject, Injectable } from "@nestjs/common";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { StaffAccount } from "../domain/staff-account.entity";

/**
 * specs/staff-management.md #2. Returns the raw entities — the controller
 * builds the response DTO field-by-field so password_hash/totp_secret_encrypted/
 * backup_code_hashes can never leak by an entity spread.
 */
@Injectable()
export class ListStaffAccounts {
  constructor(@Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository) {}

  async execute(): Promise<StaffAccount[]> {
    return this.staffAccounts.findAll();
  }
}
