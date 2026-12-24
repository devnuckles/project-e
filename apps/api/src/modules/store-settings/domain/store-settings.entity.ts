import { DEFAULT_STOREFRONT_THEME, type StorefrontThemeKey } from "./storefront-theme-registry";

export interface StoreSettingsProps {
  readonly storeName: string;
  readonly logoUrl: string | null;
  readonly tradeLicenceNumber: string | null;
  readonly businessId: string | null;
  readonly contactPhone: string | null;
  readonly contactEmail: string | null;
  readonly contactAddress: string | null;
  readonly policyTermsBn: string | null;
  readonly policyTermsEn: string | null;
  readonly policyPrivacyBn: string | null;
  readonly policyPrivacyEn: string | null;
  readonly policyReturnExchangeBn: string | null;
  readonly policyReturnExchangeEn: string | null;
  readonly whatsappNumber: string | null;
  readonly facebookPageUsername: string | null;
  readonly storefrontTheme: StorefrontThemeKey;
  readonly updatedAt: Date | null;
  readonly updatedBy: string | null;
}

/** specs/store-settings.md #1 — the one-and-only row (or the all-defaults shape if never saved). */
export const DEFAULT_STORE_SETTINGS: StoreSettingsProps = {
  storeName: "",
  logoUrl: null,
  tradeLicenceNumber: null,
  businessId: null,
  contactPhone: null,
  contactEmail: null,
  contactAddress: null,
  policyTermsBn: null,
  policyTermsEn: null,
  policyPrivacyBn: null,
  policyPrivacyEn: null,
  policyReturnExchangeBn: null,
  policyReturnExchangeEn: null,
  whatsappNumber: null,
  facebookPageUsername: null,
  storefrontTheme: DEFAULT_STOREFRONT_THEME,
  updatedAt: null,
  updatedBy: null,
};

export class StoreSettings {
  constructor(private readonly props: StoreSettingsProps) {}

  toProps(): StoreSettingsProps {
    return { ...this.props };
  }
}
