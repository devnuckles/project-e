import type { DeliveryZone } from "../ordering.types";

/**
 * specs/checkout.md #4/#5/#6. Deliberately scoped to the minimum this spec
 * needs — district, thana, zone name, delivery charge, COD/advance flags —
 * no courier-specific fields; that's specs/courier-booking.md's job on top
 * of this table. No admin CRUD endpoint is required by this task (none is
 * in checkout.md's endpoint table); real address-list curation is a
 * follow-up for a future admin feature. See the migration for the seeded
 * placeholder rows that make this testable end-to-end today.
 */
export interface DeliveryZoneRepository {
  findByDistrictThana(district: string, thana: string): Promise<DeliveryZone | null>;
}
