import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { DeliveryZoneRepository } from "../domain/ports/delivery-zone.repository";
import type { DeliveryZone } from "../domain/ordering.types";

interface DeliveryZoneRow extends QueryResultRow {
  district: string;
  thana: string;
  zone_name: string;
  delivery_charge_poisha: number;
  cod_enabled: boolean;
  advance_required: boolean;
}

/** Read-only reference data (see the port's docblock for scope). Matched case-insensitively so minor client casing differences don't spuriously 404. */
@Injectable()
export class PgDeliveryZoneRepository implements DeliveryZoneRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findByDistrictThana(district: string, thana: string): Promise<DeliveryZone | null> {
    const result = await this.pool.query<DeliveryZoneRow>(
      `SELECT district, thana, zone_name, delivery_charge_poisha, cod_enabled, advance_required
       FROM delivery_zones
       WHERE lower(trim(district)) = lower(trim($1)) AND lower(trim(thana)) = lower(trim($2))`,
      [district, thana]
    );
    const row = result.rows[0];
    return row ? toDeliveryZone(row) : null;
  }
}

function toDeliveryZone(row: DeliveryZoneRow): DeliveryZone {
  return {
    district: row.district,
    thana: row.thana,
    zoneName: row.zone_name,
    deliveryChargePoisha: row.delivery_charge_poisha,
    codEnabled: row.cod_enabled,
    advanceRequired: row.advance_required,
  };
}
