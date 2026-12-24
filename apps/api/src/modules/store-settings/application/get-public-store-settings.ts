import { Injectable } from "@nestjs/common";
import type { StorefrontThemeKey } from "../domain/storefront-theme-registry";
import { GetStoreSettings } from "./get-store-settings";

export interface PublicStoreSettings {
  readonly storeName: string;
  readonly whatsappNumber: string | null;
  readonly facebookPageUsername: string | null;
  readonly storefrontTheme: StorefrontThemeKey;
}

/**
 * specs/social-order-buttons.md #1 and docs/ui-improvement-plan.md decision 6
 * — the storefront's only legitimate reasons to read `store_settings` without
 * staff auth: the product page's WhatsApp/Messenger order links, and which
 * theme to render. Projects down to just this subset so a public,
 * unauthenticated route can never leak contact email/address or the policy
 * texts alongside it.
 */
@Injectable()
export class GetPublicStoreSettings {
  constructor(private readonly getStoreSettings: GetStoreSettings) {}

  async execute(): Promise<PublicStoreSettings> {
    const settings = await this.getStoreSettings.execute();
    return {
      storeName: settings.storeName,
      whatsappNumber: settings.whatsappNumber,
      facebookPageUsername: settings.facebookPageUsername,
      storefrontTheme: settings.storefrontTheme,
    };
  }
}
