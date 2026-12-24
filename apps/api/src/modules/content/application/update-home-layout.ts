import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import { CONTENT_TOKENS } from "../content.tokens";
import { DEFAULT_HOME_LAYOUT, type HomeLayoutProps, type HomeLayoutSection } from "../domain/home-layout.entity";
import { HOME_SECTION_KEYS } from "../domain/home-section-registry";
import type { HomeLayoutRepository } from "../domain/ports/home-layout.repository";

export interface UpdateHomeLayoutInput {
  readonly sections: readonly HomeLayoutSection[];
  readonly actorId: string;
}

/**
 * specs/home-layout.md #3-#4: full replace of the whole ordered section
 * list, same "one indivisible list" reasoning as ReorderBanners — the body
 * must name every registry key exactly once (no missing/unknown/duplicate
 * key) or the write is rejected with nothing written and no audit entry.
 */
@Injectable()
export class UpdateHomeLayout {
  constructor(
    @Inject(CONTENT_TOKENS.HomeLayoutRepository) private readonly repository: HomeLayoutRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: UpdateHomeLayoutInput): Promise<HomeLayoutProps> {
    validateSections(input.sections);

    const before = (await this.repository.get()) ?? DEFAULT_HOME_LAYOUT;
    const after = await this.repository.replace(input.sections, input.actorId);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "content.home_layout_updated",
      entityType: "home_layout_settings",
      entityId: "singleton",
      before: { sections: before.sections },
      after: { sections: after.sections },
    });

    return after;
  }
}

function validateSections(sections: readonly HomeLayoutSection[]): void {
  const seen = new Set<string>();
  for (const section of sections) {
    if (!HOME_SECTION_KEYS.includes(section.key)) {
      throw new ValidationDomainError(`Unknown home section key "${section.key}".`);
    }
    if (seen.has(section.key)) {
      throw new ValidationDomainError(`Duplicate home section key "${section.key}".`);
    }
    seen.add(section.key);
  }
  if (seen.size !== HOME_SECTION_KEYS.length) {
    const missing = HOME_SECTION_KEYS.filter((key) => !seen.has(key));
    throw new ValidationDomainError(`Missing home section key(s): ${missing.join(", ")}.`);
  }
}
