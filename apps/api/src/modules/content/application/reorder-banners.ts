import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { CONTENT_TOKENS } from "../content.tokens";
import type { BannerRepository } from "../domain/ports/banner.repository";

export interface ReorderBannersInput {
  readonly orderedBannerIds: readonly string[];
  readonly actorId: string;
}

/**
 * specs/merchandising.md #9, Edge cases: an ID for a banner deleted
 * concurrently is silently skipped by the repository's reorder() — the rest
 * of the reorder still applies.
 */
@Injectable()
export class ReorderBanners {
  constructor(
    @Inject(CONTENT_TOKENS.BannerRepository) private readonly banners: BannerRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ReorderBannersInput): Promise<void> {
    await this.banners.reorder(input.orderedBannerIds);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "content.banners_reordered",
      entityType: "banner",
      entityId: "bulk",
      before: null,
      after: { orderedBannerIds: input.orderedBannerIds },
    });
  }
}
