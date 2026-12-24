import { apiFetch } from "./api-client";

export interface PublicStoreSettings {
  readonly storeName: string;
  readonly whatsappNumber: string | null;
  readonly facebookPageUsername: string | null;
  readonly storefrontTheme: string;
}

/** specs/social-order-buttons.md #1 — no auth required, same as fetchProductBySlug. */
export async function fetchPublicStoreSettings(): Promise<PublicStoreSettings> {
  return apiFetch<PublicStoreSettings>("/store-settings/public");
}
