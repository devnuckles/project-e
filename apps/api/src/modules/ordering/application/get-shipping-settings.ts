import { Inject, Injectable } from "@nestjs/common";
import type { ShippingSettingsRepository } from "../domain/ports/shipping-settings.repository";
import type { ShippingSettings } from "../domain/ordering.types";
import { ORDERING_TOKENS } from "../ordering.tokens";

/** specs/checkout.md #5a's new admin CRUD: GET /admin/settings/shipping. */
@Injectable()
export class GetShippingSettings {
  constructor(
    @Inject(ORDERING_TOKENS.ShippingSettingsRepository) private readonly shippingSettings: ShippingSettingsRepository
  ) {}

  async execute(): Promise<ShippingSettings> {
    return this.shippingSettings.get();
  }
}
