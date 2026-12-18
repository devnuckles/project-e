import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import type { CredentialDefinition } from "../domain/credential-registry";
import type { CredentialRepository } from "../domain/ports/credential.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

export interface ClearPaymentCredentialInput {
  readonly key: string;
  readonly actorId: string;
}

/** specs/store-settings.md #8: the one explicit way to remove a stored credential. */
@Injectable()
export class ClearPaymentCredential {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.CredentialRepository) private readonly repository: CredentialRepository,
    @Inject(STORE_SETTINGS_TOKENS.CredentialRegistry) private readonly registry: readonly CredentialDefinition[],
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ClearPaymentCredentialInput): Promise<void> {
    const definition = this.registry.find((candidate) => candidate.key === input.key);
    if (!definition) {
      throw new NotFoundDomainError(`Unknown credential: "${input.key}".`);
    }

    const before = await this.repository.findByKey(input.key);
    const wasSet = before !== null;

    await this.repository.clear(input.key);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "store_settings.credential_cleared",
      entityType: "payment_credential",
      entityId: input.key,
      before: { wasSet },
      after: { isSet: false },
    });
  }
}
