import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import type { DeliveryZoneInput, DeliveryZoneRepository } from "../domain/ports/delivery-zone.repository";
import type { DeliveryZone } from "../domain/ordering.types";
import { ORDERING_TOKENS } from "../ordering.tokens";

export interface DeliveryZoneWriteInput extends DeliveryZoneInput {
  readonly actorId: string | null;
}

function validate(input: DeliveryZoneInput): void {
  if (!input.district.trim() || !input.thana.trim() || !input.zoneName.trim()) {
    throw new ValidationDomainError("district, thana and zoneName are required.");
  }
  if (input.deliveryChargePoisha < 0) {
    throw new ValidationDomainError("deliveryChargePoisha must not be negative.");
  }
  if (input.chargeType === "per_kg") {
    if (input.perKgBasePoisha === null || input.perKgBasePoisha < 0) {
      throw new ValidationDomainError("perKgBasePoisha is required and must not be negative for a per_kg zone.");
    }
    if (input.perKgRatePoisha === null || input.perKgRatePoisha < 0) {
      throw new ValidationDomainError("perKgRatePoisha is required and must not be negative for a per_kg zone.");
    }
  }
}

/**
 * specs/checkout.md #5a's new admin CRUD. `POST /admin/settings/delivery-zones`
 * (create) isn't in checkout.md's own endpoint table (only GET/PUT are
 * listed) but is required per this task's explicit instruction — "you'll
 * need a POST ... since none exist yet and an Owner needs to add new ones,
 * not just edit" — same "documented ad-hoc addition" precedent as
 * courier-district-defaults.controller.ts's own docblock. `create`/`update`
 * share this one use case (and its validation) since both write the same
 * full row shape; PUT additionally 404s if the id doesn't exist.
 */
@Injectable()
export class UpsertDeliveryZone {
  constructor(
    @Inject(ORDERING_TOKENS.DeliveryZoneRepository) private readonly deliveryZones: DeliveryZoneRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async create(input: DeliveryZoneWriteInput): Promise<DeliveryZone> {
    validate(input);
    const zone = await this.deliveryZones.create(input);
    await this.record("delivery_zone.created", zone.id, input.actorId, null, zone);
    return zone;
  }

  async update(id: string, input: DeliveryZoneWriteInput): Promise<DeliveryZone> {
    validate(input);
    const before = await this.deliveryZones.findById(id);
    if (!before) throw new NotFoundDomainError("Delivery zone not found.");
    const updated = await this.deliveryZones.update(id, input);
    if (!updated) throw new NotFoundDomainError("Delivery zone not found.");
    await this.record("delivery_zone.updated", id, input.actorId, before, updated);
    return updated;
  }

  private async record(
    action: string,
    entityId: string,
    actorId: string | null,
    before: DeliveryZone | null,
    after: DeliveryZone
  ): Promise<void> {
    await this.auditLog.record({
      actorType: actorId ? "staff" : "system",
      actorId,
      action,
      entityType: "delivery_zone",
      entityId,
      before: before ? { ...before } : null,
      after: { ...after },
    });
  }
}
