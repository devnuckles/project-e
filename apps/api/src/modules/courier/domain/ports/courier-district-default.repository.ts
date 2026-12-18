import type { Courier } from "../courier.types";

export interface CourierDistrictDefault {
  readonly district: string;
  readonly courier: Courier;
  readonly updatedAt: Date;
  readonly updatedBy: string | null;
}

/**
 * specs/courier-booking.md #2 and Edge cases "District has no configured
 * default courier" — Settings → Payments and couriers, Owner/Manager-edited
 * (PRD "Courier booking and labels" permission row).
 */
export interface CourierDistrictDefaultRepository {
  findAll(): Promise<readonly CourierDistrictDefault[]>;
  findByDistrict(district: string): Promise<CourierDistrictDefault | null>;
  upsert(district: string, courier: Courier, updatedBy: string | null): Promise<CourierDistrictDefault>;
}
