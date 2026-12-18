import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { COURIER_TOKENS } from "../courier.tokens";
import type { Courier } from "../domain/courier.types";
import type { CourierDistrictDefault } from "../domain/ports/courier-district-default.repository";
import type { CourierDistrictDefaultRepository } from "../domain/ports/courier-district-default.repository";

export interface SetCourierDistrictDefaultInput {
  readonly district: string;
  readonly courier: Courier;
  readonly actorId: string | null;
}

/**
 * specs/courier-booking.md #2 and Edge cases "District has no configured
 * default courier" — Settings → Payments and couriers. Not in the spec's
 * endpoint table (only booking/refresh/label/webhooks are listed there),
 * but required for #2's own behaviour to exist as an admin-editable
 * setting at all — added per this task's explicit instruction, same
 * Owner/Manager access as the PRD's "Courier booking and labels" row.
 */
@Injectable()
export class SetCourierDistrictDefault {
  constructor(
    @Inject(COURIER_TOKENS.DistrictDefaultRepository) private readonly districtDefaults: CourierDistrictDefaultRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: SetCourierDistrictDefaultInput): Promise<CourierDistrictDefault> {
    const before = await this.districtDefaults.findByDistrict(input.district);
    const updated = await this.districtDefaults.upsert(input.district, input.courier, input.actorId);

    await this.auditLog.record({
      actorType: input.actorId ? "staff" : "system",
      actorId: input.actorId,
      action: "courier.district_default_set",
      entityType: "courier_district_default",
      entityId: input.district,
      before: before ? { courier: before.courier } : null,
      after: { courier: updated.courier },
    });

    return updated;
  }
}
