import type { DeliveryZone } from "../ordering.types";

/** Fields an Owner/Manager can set when creating or editing a zone (specs/checkout.md #5a's new admin CRUD — see the Settings controller's docblock for the exact endpoint shapes, since none of this existed before this task). */
export interface DeliveryZoneInput {
  readonly district: string;
  readonly thana: string;
  readonly zoneName: string;
  readonly chargeType: DeliveryZone["chargeType"];
  readonly deliveryChargePoisha: number;
  readonly perKgBasePoisha: number | null;
  readonly perKgRatePoisha: number | null;
  readonly codEnabled: boolean;
  readonly advanceRequired: boolean;
}

/**
 * specs/checkout.md #4/#5/#6/#5a. Deliberately scoped to the minimum this
 * spec needs — district, thana, zone name, charge type/amounts, COD/advance
 * flags — no courier-specific fields; that's specs/courier-booking.md's job
 * on top of this table. `findByDistrictThana` backs the public quote/order
 * flow; `findById`/`list`/`create`/`update` back the new Owner/Manager
 * settings CRUD added by #5a (none existed before this task — real
 * address-list curation was previously a seed-data-only placeholder).
 */
export interface DeliveryZoneRepository {
  findByDistrictThana(district: string, thana: string): Promise<DeliveryZone | null>;
  findById(id: string): Promise<DeliveryZone | null>;
  list(): Promise<readonly DeliveryZone[]>;
  create(input: DeliveryZoneInput): Promise<DeliveryZone>;
  /** Returns null if no zone exists with this id (caller surfaces NotFoundDomainError). */
  update(id: string, input: DeliveryZoneInput): Promise<DeliveryZone | null>;
}
