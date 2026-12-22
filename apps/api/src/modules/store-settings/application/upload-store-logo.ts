import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { validateImageUpload } from "../../shared/domain/media-validation";
import type { MediaStorage, UploadedMedia } from "../../catalog/domain/ports/media-storage";
import { DEFAULT_STORE_SETTINGS, type StoreSettingsProps } from "../domain/store-settings.entity";
import type { StoreSettingsRepository } from "../domain/ports/store-settings.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

export interface UploadStoreLogoInput {
  readonly media: UploadedMedia;
  readonly actorId: string;
}

/** specs/store-settings.md #3. Reuses Catalog's MediaStorage port/stand-in verbatim — no new upload mechanism. */
@Injectable()
export class UploadStoreLogo {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.StoreSettingsRepository) private readonly repository: StoreSettingsRepository,
    @Inject(STORE_SETTINGS_TOKENS.MediaStorage) private readonly mediaStorage: MediaStorage,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: UploadStoreLogoInput): Promise<StoreSettingsProps> {
    validateImageUpload(input.media);

    const before = (await this.repository.get()) ?? DEFAULT_STORE_SETTINGS;
    const stored = await this.mediaStorage.upload(input.media);
    const after = await this.repository.upsert({ logoUrl: stored.url }, input.actorId);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "store_settings.logo_updated",
      entityType: "store_settings",
      entityId: "singleton",
      before: { logoUrl: before.logoUrl },
      after: { logoUrl: after.logoUrl },
    });

    return after;
  }
}
