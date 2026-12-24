import type { StoreSettingsProps } from "../store-settings.entity";
import type { StorefrontThemeKey } from "../storefront-theme-registry";

export interface StoreSettingsPatch {
  readonly storeName?: string;
  readonly logoUrl?: string | null;
  readonly tradeLicenceNumber?: string | null;
  readonly businessId?: string | null;
  readonly contactPhone?: string | null;
  readonly contactEmail?: string | null;
  readonly contactAddress?: string | null;
  readonly policyTermsBn?: string | null;
  readonly policyTermsEn?: string | null;
  readonly policyPrivacyBn?: string | null;
  readonly policyPrivacyEn?: string | null;
  readonly policyReturnExchangeBn?: string | null;
  readonly policyReturnExchangeEn?: string | null;
  readonly whatsappNumber?: string | null;
  readonly facebookPageUsername?: string | null;
  readonly storefrontTheme?: StorefrontThemeKey;
}

export interface StoreSettingsRepository {
  /** Returns the saved row, or null if nothing has ever been saved (caller applies DEFAULT_STORE_SETTINGS). */
  get(): Promise<StoreSettingsProps | null>;
  /** Upserts the singleton row, merging `patch` onto whatever exists (or the defaults, if nothing does). */
  upsert(patch: StoreSettingsPatch, updatedBy: string | null): Promise<StoreSettingsProps>;
}
