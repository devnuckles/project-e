import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { DEFAULT_STORE_SETTINGS, type StoreSettingsProps } from "../domain/store-settings.entity";
import type { StoreSettingsPatch, StoreSettingsRepository } from "../domain/ports/store-settings.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

export interface UpdateStoreSettingsInput {
  readonly patch: StoreSettingsPatch;
  readonly actorId: string;
}

/** specs/store-settings.md #2: partial update, audit logged with before/after of the changed fields only. */
@Injectable()
export class UpdateStoreSettings {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.StoreSettingsRepository) private readonly repository: StoreSettingsRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: UpdateStoreSettingsInput): Promise<StoreSettingsProps> {
    const before = (await this.repository.get()) ?? DEFAULT_STORE_SETTINGS;
    const after = await this.repository.upsert(input.patch, input.actorId);

    const changedFields = Object.keys(input.patch) as (keyof StoreSettingsPatch)[];
    const beforeChanged: Record<string, unknown> = {};
    const afterChanged: Record<string, unknown> = {};
    for (const field of changedFields) {
      beforeChanged[field] = before[field];
      afterChanged[field] = after[field];
    }

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "store_settings.updated",
      entityType: "store_settings",
      entityId: "singleton",
      before: beforeChanged,
      after: afterChanged,
    });

    return after;
  }
}
