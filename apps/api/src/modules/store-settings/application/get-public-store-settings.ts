import { Injectable } from "@nestjs/common";
import { GetStoreSettings } from "./get-store-settings";

export interface PublicStoreSettings {
  readonly storeName: string;
  readonly whatsappNumber: string | null;
  readonly facebookPageUsername: string | null;
}

/**
 * specs/social-order-buttons.md #1 — the storefront's only legitimate reason
 * to read `store_settings` without staff auth: it needs these two contact
 * handles to build the product page's WhatsApp/Messenger order links.
 * Projects down to just this subset so a public, unauthenticated route can
 * never leak contact email/address or the policy texts alongside it.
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
    };
  }
}
