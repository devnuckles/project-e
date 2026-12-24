import type { Pool } from "pg";
import type { StoreSettingsProps } from "../domain/store-settings.entity";
import { DEFAULT_STORE_SETTINGS } from "../domain/store-settings.entity";
import type { StoreSettingsPatch, StoreSettingsRepository } from "../domain/ports/store-settings.repository";
import type { StorefrontThemeKey } from "../domain/storefront-theme-registry";

interface StoreSettingsRow {
  store_name: string;
  logo_url: string | null;
  trade_licence_number: string | null;
  business_id: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  contact_address: string | null;
  policy_terms_bn: string | null;
  policy_terms_en: string | null;
  policy_privacy_bn: string | null;
  policy_privacy_en: string | null;
  policy_return_exchange_bn: string | null;
  policy_return_exchange_en: string | null;
  whatsapp_number: string | null;
  facebook_page_username: string | null;
  storefront_theme: StorefrontThemeKey;
  updated_at: Date;
  updated_by: string | null;
}

export class PgStoreSettingsRepository implements StoreSettingsRepository {
  constructor(private readonly pool: Pool) {}

  async get(): Promise<StoreSettingsProps | null> {
    const result = await this.pool.query<StoreSettingsRow>("SELECT * FROM store_settings WHERE singleton = true");
    const row = result.rows[0];
    return row ? toProps(row) : null;
  }

  async upsert(patch: StoreSettingsPatch, updatedBy: string | null): Promise<StoreSettingsProps> {
    const existing = (await this.get()) ?? DEFAULT_STORE_SETTINGS;
    const merged: StoreSettingsProps = { ...existing, ...patch, updatedAt: new Date(), updatedBy };

    const result = await this.pool.query<StoreSettingsRow>(
      `INSERT INTO store_settings (
         singleton, store_name, logo_url, trade_licence_number, business_id,
         contact_phone, contact_email, contact_address,
         policy_terms_bn, policy_terms_en, policy_privacy_bn, policy_privacy_en,
         policy_return_exchange_bn, policy_return_exchange_en,
         whatsapp_number, facebook_page_username, storefront_theme, updated_at, updated_by
       )
       VALUES (true, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $17, now(), $16)
       ON CONFLICT (singleton) DO UPDATE SET
         store_name = $1, logo_url = $2, trade_licence_number = $3, business_id = $4,
         contact_phone = $5, contact_email = $6, contact_address = $7,
         policy_terms_bn = $8, policy_terms_en = $9, policy_privacy_bn = $10, policy_privacy_en = $11,
         policy_return_exchange_bn = $12, policy_return_exchange_en = $13,
         whatsapp_number = $14, facebook_page_username = $15, storefront_theme = $17,
         updated_at = now(), updated_by = $16
       RETURNING *`,
      [
        merged.storeName,
        merged.logoUrl,
        merged.tradeLicenceNumber,
        merged.businessId,
        merged.contactPhone,
        merged.contactEmail,
        merged.contactAddress,
        merged.policyTermsBn,
        merged.policyTermsEn,
        merged.policyPrivacyBn,
        merged.policyPrivacyEn,
        merged.policyReturnExchangeBn,
        merged.policyReturnExchangeEn,
        merged.whatsappNumber,
        merged.facebookPageUsername,
        updatedBy,
        merged.storefrontTheme,
      ]
    );
    // INSERT ... ON CONFLICT ... RETURNING always returns exactly one row.
    return toProps(result.rows[0]!);
  }
}

function toProps(row: StoreSettingsRow): StoreSettingsProps {
  return {
    storeName: row.store_name,
    logoUrl: row.logo_url,
    tradeLicenceNumber: row.trade_licence_number,
    businessId: row.business_id,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    contactAddress: row.contact_address,
    policyTermsBn: row.policy_terms_bn,
    policyTermsEn: row.policy_terms_en,
    policyPrivacyBn: row.policy_privacy_bn,
    policyPrivacyEn: row.policy_privacy_en,
    policyReturnExchangeBn: row.policy_return_exchange_bn,
    policyReturnExchangeEn: row.policy_return_exchange_en,
    whatsappNumber: row.whatsapp_number,
    facebookPageUsername: row.facebook_page_username,
    storefrontTheme: row.storefront_theme,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}
