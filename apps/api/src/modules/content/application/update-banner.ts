import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CONTENT_TOKENS } from "../content.tokens";
import type { BannerProps } from "../domain/banner.entity";
import type { BannerRepository } from "../domain/ports/banner.repository";

export type UpdateBannerInput = Partial<Omit<BannerProps, "id" | "createdAt" | "updatedAt">> & {
  readonly bannerId: string;
  readonly actorId: string;
};

/** specs/merchandising.md #9-#10. */
@Injectable()
export class UpdateBanner {
  constructor(
    @Inject(CONTENT_TOKENS.BannerRepository) private readonly banners: BannerRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: UpdateBannerInput): Promise<void> {
    const banner = await this.banners.findById(input.bannerId);
    if (!banner) {
      throw new NotFoundDomainError("Banner not found.");
    }

    const { bannerId, actorId, ...patch } = input;
    void bannerId;
    const before = banner.toProps();
    const updated = banner.withUpdated(patch);
    await this.banners.save(updated);

    await this.auditLog.record({
      actorType: "staff",
      actorId,
      action: "content.banner_updated",
      entityType: "banner",
      entityId: banner.id,
      before: { ...before },
      after: { ...updated.toProps() },
    });
  }
}
