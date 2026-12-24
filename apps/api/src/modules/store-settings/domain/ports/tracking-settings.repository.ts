import type { TrackingSettingsProps } from "../tracking-settings.entity";

export interface TrackingSettingsPatch {
  readonly metaPixelId?: string | null;
  readonly ga4MeasurementId?: string | null;
  readonly trackingEnabled?: boolean;
}

export interface TrackingSettingsRepository {
  /** Returns the saved row, or null if nothing has ever been saved (caller applies DEFAULT_TRACKING_SETTINGS). */
  get(): Promise<TrackingSettingsProps | null>;
  /** Upserts the singleton row, merging `patch` onto whatever exists (or the defaults, if nothing does). */
  upsert(patch: TrackingSettingsPatch, updatedBy: string | null): Promise<TrackingSettingsProps>;
}
