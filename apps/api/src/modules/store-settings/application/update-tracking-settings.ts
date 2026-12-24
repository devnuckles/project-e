import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { DEFAULT_TRACKING_SETTINGS, type TrackingSettingsProps } from "../domain/tracking-settings.entity";
import type { TrackingSettingsPatch, TrackingSettingsRepository } from "../domain/ports/tracking-settings.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

export interface UpdateTrackingSettingsInput {
  readonly patch: TrackingSettingsPatch;
  readonly actorId: string;
}

@Injectable()
export class UpdateTrackingSettings {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.TrackingSettingsRepository) private readonly repository: TrackingSettingsRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: UpdateTrackingSettingsInput): Promise<TrackingSettingsProps> {
    const before = (await this.repository.get()) ?? DEFAULT_TRACKING_SETTINGS;
    const after = await this.repository.upsert(input.patch, input.actorId);

    const changedFields = Object.keys(input.patch) as (keyof TrackingSettingsPatch)[];
    const beforeChanged: Record<string, unknown> = {};
    const afterChanged: Record<string, unknown> = {};
    for (const field of changedFields) {
      beforeChanged[field] = before[field];
      afterChanged[field] = after[field];
    }

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "tracking_settings.updated",
      entityType: "tracking_settings",
      entityId: "singleton",
      before: beforeChanged,
      after: afterChanged,
    });

    return after;
  }
}
