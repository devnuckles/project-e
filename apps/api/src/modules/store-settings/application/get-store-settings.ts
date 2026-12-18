import { Inject, Injectable } from "@nestjs/common";
import { DEFAULT_STORE_SETTINGS, type StoreSettingsProps } from "../domain/store-settings.entity";
import type { StoreSettingsRepository } from "../domain/ports/store-settings.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

/** specs/store-settings.md #1: always readable, defaults until anything is saved. */
@Injectable()
export class GetStoreSettings {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.StoreSettingsRepository) private readonly repository: StoreSettingsRepository
  ) {}

  async execute(): Promise<StoreSettingsProps> {
    const saved = await this.repository.get();
    return saved ?? DEFAULT_STORE_SETTINGS;
  }
}
