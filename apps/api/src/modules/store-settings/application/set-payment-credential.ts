import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import type { CredentialDefinition } from "../domain/credential-registry";
import type { CredentialEncryptionService } from "../domain/ports/credential-encryption.service";
import type { CredentialRepository } from "../domain/ports/credential.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

export interface SetPaymentCredentialInput {
  readonly key: string;
  readonly value: string;
  readonly actorId: string;
}

/**
 * specs/store-settings.md #7: blank is rejected, never treated as "clear" —
 * clearing is DELETE (ClearPaymentCredential), a separate explicit action.
 */
@Injectable()
export class SetPaymentCredential {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.CredentialRepository) private readonly repository: CredentialRepository,
    @Inject(STORE_SETTINGS_TOKENS.CredentialRegistry) private readonly registry: readonly CredentialDefinition[],
    @Inject(STORE_SETTINGS_TOKENS.CredentialEncryption) private readonly encryption: CredentialEncryptionService,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: SetPaymentCredentialInput): Promise<void> {
    const definition = this.registry.find((candidate) => candidate.key === input.key);
    if (!definition) {
      throw new NotFoundDomainError(`Unknown credential: "${input.key}".`);
    }
    if (input.value.trim().length === 0) {
      throw new ValidationDomainError("A credential value cannot be blank — leave the field untouched to keep the existing value.");
    }

    const before = await this.repository.findByKey(input.key);
    const wasSet = before !== null;

    const valueEncrypted = this.encryption.encrypt(input.value);
    await this.repository.upsert(input.key, valueEncrypted, input.actorId);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "store_settings.credential_set",
      entityType: "payment_credential",
      entityId: input.key,
      before: { wasSet },
      after: { isSet: true },
    });
  }
}
