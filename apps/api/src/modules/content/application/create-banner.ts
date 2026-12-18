import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { CONTENT_TOKENS } from "../content.tokens";
import { Banner } from "../domain/banner.entity";
import type { BannerRepository } from "../domain/ports/banner.repository";

export interface CreateBannerInput {
  readonly mediaUrl: string;
  readonly altText?: string | null;
  readonly headline: string;
  readonly linkTarget: string;
  readonly startsAt?: Date | null;
  readonly endsAt?: Date | null;
  readonly active?: boolean;
  readonly sortOrder?: number;
  readonly actorId: string;
}

/** specs/merchandising.md #6, #9-#10: every write is role-checked by the controller and audit logged here. */
@Injectable()
export class CreateBanner {
  constructor(
    @Inject(CONTENT_TOKENS.BannerRepository) private readonly banners: BannerRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: CreateBannerInput): Promise<Banner> {
    const now = new Date();
    const banner = new Banner({
      id: randomUUID(),
      mediaUrl: input.mediaUrl,
      altText: input.altText ?? null,
      headline: input.headline,
      linkTarget: input.linkTarget,
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      active: input.active ?? true,
      sortOrder: input.sortOrder ?? 0,
      createdAt: now,
      updatedAt: now,
    });

    await this.banners.create(banner);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "content.banner_created",
      entityType: "banner",
      entityId: banner.id,
      before: null,
      after: { ...banner.toProps() },
    });

    return banner;
  }
}
