import { Inject, Injectable } from "@nestjs/common";
import { DEFAULT_TRACKING_SETTINGS, type TrackingSettingsProps } from "../domain/tracking-settings.entity";
import type { TrackingSettingsRepository } from "../domain/ports/tracking-settings.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

@Injectable()
export class GetTrackingSettings {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.TrackingSettingsRepository) private readonly repository: TrackingSettingsRepository
  ) {}

  async execute(): Promise<TrackingSettingsProps> {
    const saved = await this.repository.get();
    return saved ?? DEFAULT_TRACKING_SETTINGS;
  }
}
