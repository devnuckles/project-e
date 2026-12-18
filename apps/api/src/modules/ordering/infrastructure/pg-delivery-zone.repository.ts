import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { DeliveryZoneInput, DeliveryZoneRepository } from "../domain/ports/delivery-zone.repository";
import type { DeliveryZone } from "../domain/ordering.types";

interface DeliveryZoneRow extends QueryResultRow {
  id: string;
  district: string;
  thana: string;
  zone_name: string;
  charge_type: DeliveryZone["chargeType"];
  delivery_charge_poisha: number;
  per_kg_base_poisha: number | null;
  per_kg_rate_poisha: number | null;
  cod_enabled: boolean;
  advance_required: boolean;
}

const COLUMNS = `id, district, thana, zone_name, charge_type, delivery_charge_poisha, per_kg_base_poisha, per_kg_rate_poisha, cod_enabled, advance_required`;

/** Read-only reference data for the public quote/order flow, plus the new Owner/Manager CRUD added by specs/checkout.md #5a (see the port's docblock for scope). Matched case-insensitively so minor client casing differences don't spuriously 404. */
@Injectable()
export class PgDeliveryZoneRepository implements DeliveryZoneRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findByDistrictThana(district: string, thana: string): Promise<DeliveryZone | null> {
    const result = await this.pool.query<DeliveryZoneRow>(
      `SELECT ${COLUMNS} FROM delivery_zones
       WHERE lower(trim(district)) = lower(trim($1)) AND lower(trim(thana)) = lower(trim($2))`,
      [district, thana]
    );
    const row = result.rows[0];
    return row ? toDeliveryZone(row) : null;
  }

  async findById(id: string): Promise<DeliveryZone | null> {
    const result = await this.pool.query<DeliveryZoneRow>(`SELECT ${COLUMNS} FROM delivery_zones WHERE id = $1`, [id]);
    const row = result.rows[0];
    return row ? toDeliveryZone(row) : null;
  }

  async list(): Promise<readonly DeliveryZone[]> {
    const result = await this.pool.query<DeliveryZoneRow>(
      `SELECT ${COLUMNS} FROM delivery_zones ORDER BY district ASC, thana ASC`
    );
    return result.rows.map(toDeliveryZone);
  }

  async create(input: DeliveryZoneInput): Promise<DeliveryZone> {
    const result = await this.pool.query<DeliveryZoneRow>(
      `INSERT INTO delivery_zones (id, district, thana, zone_name, charge_type, delivery_charge_poisha, per_kg_base_poisha, per_kg_rate_poisha, cod_enabled, advance_required)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING ${COLUMNS}`,
      [
        randomUUID(),
        input.district,
        input.thana,
        input.zoneName,
        input.chargeType,
        input.deliveryChargePoisha,
        input.perKgBasePoisha,
        input.perKgRatePoisha,
        input.codEnabled,
        input.advanceRequired,
      ]
    );
    return toDeliveryZone(result.rows[0]!);
  }

  async update(id: string, input: DeliveryZoneInput): Promise<DeliveryZone | null> {
    const result = await this.pool.query<DeliveryZoneRow>(
      `UPDATE delivery_zones SET
         district = $2, thana = $3, zone_name = $4, charge_type = $5, delivery_charge_poisha = $6,
         per_kg_base_poisha = $7, per_kg_rate_poisha = $8, cod_enabled = $9, advance_required = $10
       WHERE id = $1
       RETURNING ${COLUMNS}`,
      [
        id,
        input.district,
        input.thana,
        input.zoneName,
        input.chargeType,
        input.deliveryChargePoisha,
        input.perKgBasePoisha,
        input.perKgRatePoisha,
        input.codEnabled,
        input.advanceRequired,
      ]
    );
    return result.rows[0] ? toDeliveryZone(result.rows[0]) : null;
  }
}

function toDeliveryZone(row: DeliveryZoneRow): DeliveryZone {
  return {
    id: row.id,
    district: row.district,
    thana: row.thana,
    zoneName: row.zone_name,
    chargeType: row.charge_type,
    deliveryChargePoisha: row.delivery_charge_poisha,
    perKgBasePoisha: row.per_kg_base_poisha,
    perKgRatePoisha: row.per_kg_rate_poisha,
    codEnabled: row.cod_enabled,
    advanceRequired: row.advance_required,
  };
}
