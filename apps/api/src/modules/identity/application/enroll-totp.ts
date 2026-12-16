import { randomInt } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { PasswordHasher } from "../domain/ports/password-hasher";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { TotpService } from "../domain/ports/totp.service";

export interface EnrollTotpInput {
  readonly staffAccountId: string;
  readonly accountLabel: string;
}

export interface EnrollTotpResult {
  readonly otpauthUri: string;
  readonly backupCodes: readonly string[];
}

const BACKUP_CODE_COUNT = 10;

/**
 * specs/auth.md #5. Backup codes are shown once in plaintext here and
 * never again — only their hashes are persisted.
 */
@Injectable()
export class EnrollTotp {
  constructor(
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(IDENTITY_TOKENS.TotpService) private readonly totp: TotpService,
    @Inject(IDENTITY_TOKENS.PasswordHasher) private readonly passwordHasher: PasswordHasher
  ) {}

  async execute(input: EnrollTotpInput): Promise<EnrollTotpResult> {
    const account = await this.staffAccounts.findById(input.staffAccountId);
    if (!account) {
      throw new NotFoundDomainError("Staff account not found.");
    }

    const { secretEncrypted, otpauthUri } = this.totp.generateSecret(input.accountLabel);

    const backupCodes = Array.from({ length: BACKUP_CODE_COUNT }, generateBackupCode);
    const backupCodeHashes = await Promise.all(backupCodes.map((code) => this.passwordHasher.hash(code)));

    await this.staffAccounts.save(account.withPendingTotpEnrollment(secretEncrypted, backupCodeHashes));

    return { otpauthUri, backupCodes };
  }
}

function generateBackupCode(): string {
  // 10 digits, grouped for readability (e.g. "4821 09573 1"-ish shape kept
  // simple as a single run of digits; formatting is a client concern).
  let code = "";
  for (let i = 0; i < 10; i += 1) {
    code += randomInt(0, 10).toString();
  }
  return code;
}
