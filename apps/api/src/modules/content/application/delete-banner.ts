import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CONTENT_TOKENS } from "../content.tokens";
import type { BannerRepository } from "../domain/ports/banner.repository";

export interface DeleteBannerInput {
  readonly bannerId: string;
  readonly actorId: string;
}

/** specs/merchandising.md #9: hard delete — banners are ephemeral marketing content, not a ledger. */
@Injectable()
export class DeleteBanner {
  constructor(
    @Inject(CONTENT_TOKENS.BannerRepository) private readonly banners: BannerRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: DeleteBannerInput): Promise<void> {
    const banner = await this.banners.findById(input.bannerId);
    if (!banner) {
      throw new NotFoundDomainError("Banner not found.");
    }

    await this.banners.delete(input.bannerId);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "content.banner_deleted",
      entityType: "banner",
      entityId: banner.id,
      before: { ...banner.toProps() },
      after: null,
    });
  }
}
