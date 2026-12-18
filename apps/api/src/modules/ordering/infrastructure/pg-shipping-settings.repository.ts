import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { ShippingSettingsRepository } from "../domain/ports/shipping-settings.repository";
import type { ShippingSettings } from "../domain/ordering.types";

interface ShippingSettingsRow extends QueryResultRow {
  free_shipping_threshold_poisha: number | null;
}

/** specs/checkout.md #5a: the single `shipping_settings` row (id = 1, seeded by the migration). */
@Injectable()
export class PgShippingSettingsRepository implements ShippingSettingsRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async get(): Promise<ShippingSettings> {
    const result = await this.pool.query<ShippingSettingsRow>(
      "SELECT free_shipping_threshold_poisha FROM shipping_settings WHERE id = 1"
    );
    const row = result.rows[0];
    return { freeShippingThresholdPoisha: row?.free_shipping_threshold_poisha ?? null };
  }

  async update(settings: ShippingSettings, updatedBy: string | null): Promise<ShippingSettings> {
    const result = await this.pool.query<ShippingSettingsRow>(
      `UPDATE shipping_settings SET free_shipping_threshold_poisha = $1, updated_at = now(), updated_by = $2
       WHERE id = 1
       RETURNING free_shipping_threshold_poisha`,
      [settings.freeShippingThresholdPoisha, updatedBy]
    );
    return { freeShippingThresholdPoisha: result.rows[0]?.free_shipping_threshold_poisha ?? null };
  }
}
