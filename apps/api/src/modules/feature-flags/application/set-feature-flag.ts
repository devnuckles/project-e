import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import type { FeatureFlagDefinition } from "../domain/feature-flag-registry";
import type { FeatureFlagRepository } from "../domain/ports/feature-flag.repository";
import { FEATURE_FLAGS_TOKENS } from "../feature-flags.tokens";

export interface SetFeatureFlagInput {
  readonly key: string;
  readonly enabled: boolean;
  readonly actorId: string;
}

/** specs/feature-flags.md #3: only a key already in the registry can be set — never auto-created. */
@Injectable()
export class SetFeatureFlag {
  constructor(
    @Inject(FEATURE_FLAGS_TOKENS.Repository) private readonly repository: FeatureFlagRepository,
    @Inject(FEATURE_FLAGS_TOKENS.Registry) private readonly registry: readonly FeatureFlagDefinition[],
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: SetFeatureFlagInput): Promise<void> {
    const definition = this.registry.find((candidate) => candidate.key === input.key);
    if (!definition) {
      throw new NotFoundDomainError(`Unknown feature flag: "${input.key}".`);
    }

    const before = await this.repository.findByKey(input.key);
    const wasEnabled = before?.enabled ?? definition.defaultEnabled;

    await this.repository.upsert(input.key, input.enabled, input.actorId);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "feature_flags.set",
      entityType: "feature_flag",
      entityId: input.key,
      before: { enabled: wasEnabled },
      after: { enabled: input.enabled },
    });
  }
}
