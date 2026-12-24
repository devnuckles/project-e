import type { Pool } from "pg";
import type { TrackingSettingsProps } from "../domain/tracking-settings.entity";
import { DEFAULT_TRACKING_SETTINGS } from "../domain/tracking-settings.entity";
import type { TrackingSettingsPatch, TrackingSettingsRepository } from "../domain/ports/tracking-settings.repository";

interface TrackingSettingsRow {
  meta_pixel_id: string | null;
  ga4_measurement_id: string | null;
  tracking_enabled: boolean;
  updated_at: Date | null;
  updated_by: string | null;
}

export class PgTrackingSettingsRepository implements TrackingSettingsRepository {
  constructor(private readonly pool: Pool) {}

  async get(): Promise<TrackingSettingsProps | null> {
    const result = await this.pool.query<TrackingSettingsRow>(
      "SELECT * FROM tracking_settings WHERE singleton = true"
    );
    const row = result.rows[0];
    return row ? toProps(row) : null;
  }

  async upsert(patch: TrackingSettingsPatch, updatedBy: string | null): Promise<TrackingSettingsProps> {
    const existing = (await this.get()) ?? DEFAULT_TRACKING_SETTINGS;
    const merged: TrackingSettingsProps = { ...existing, ...patch, updatedAt: new Date(), updatedBy };

    const result = await this.pool.query<TrackingSettingsRow>(
      `INSERT INTO tracking_settings (singleton, meta_pixel_id, ga4_measurement_id, tracking_enabled, updated_at, updated_by)
       VALUES (true, $1, $2, $3, now(), $4)
       ON CONFLICT (singleton) DO UPDATE SET
         meta_pixel_id = $1, ga4_measurement_id = $2, tracking_enabled = $3, updated_at = now(), updated_by = $4
       RETURNING *`,
      [merged.metaPixelId, merged.ga4MeasurementId, merged.trackingEnabled, updatedBy]
    );
    // INSERT ... ON CONFLICT ... RETURNING always returns exactly one row.
    return toProps(result.rows[0]!);
  }
}

function toProps(row: TrackingSettingsRow): TrackingSettingsProps {
  return {
    metaPixelId: row.meta_pixel_id,
    ga4MeasurementId: row.ga4_measurement_id,
    trackingEnabled: row.tracking_enabled,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}
