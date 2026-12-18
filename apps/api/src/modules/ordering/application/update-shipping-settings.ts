import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import type { ShippingSettingsRepository } from "../domain/ports/shipping-settings.repository";
import type { ShippingSettings } from "../domain/ordering.types";
import { ORDERING_TOKENS } from "../ordering.tokens";

export interface UpdateShippingSettingsInput {
  readonly freeShippingThresholdPoisha: number | null;
  readonly actorId: string | null;
}

/** specs/checkout.md #5a's new admin CRUD: PUT /admin/settings/shipping. */
@Injectable()
export class UpdateShippingSettings {
  constructor(
    @Inject(ORDERING_TOKENS.ShippingSettingsRepository) private readonly shippingSettings: ShippingSettingsRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: UpdateShippingSettingsInput): Promise<ShippingSettings> {
    if (input.freeShippingThresholdPoisha !== null && input.freeShippingThresholdPoisha < 0) {
      throw new ValidationDomainError("freeShippingThresholdPoisha must not be negative.");
    }

    const before = await this.shippingSettings.get();
    const after = await this.shippingSettings.update(
      { freeShippingThresholdPoisha: input.freeShippingThresholdPoisha },
      input.actorId
    );

    await this.auditLog.record({
      actorType: input.actorId ? "staff" : "system",
      actorId: input.actorId,
      action: "shipping_settings.updated",
      entityType: "shipping_settings",
      entityId: "1",
      before: { ...before },
      after: { ...after },
    });

    return after;
  }
}
