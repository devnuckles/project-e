export type CredentialProvider = "sslcommerz" | "sms" | "pathao" | "steadfast" | "meta";

export interface CredentialDefinition {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly provider: CredentialProvider;
}

/**
 * specs/store-settings.md #5, #21. Owner-only (Settings → Payments and couriers,
 * the PRD's one explicit "(owner only)" Settings parenthetical) regardless of
 * provider — the Meta entry is a secret (server-side API token) so it lives
 * here rather than in the plain, Owner+Manager tracking_settings table. A
 * credential only exists once it's in this list — PUT/DELETE 404 for any key
 * not listed, same "no on-the-fly keys" precedent as FEATURE_FLAG_REGISTRY.
 * Real values are never defaulted here (unlike feature flags' defaultEnabled)
 * — an unset credential simply has no row until an Owner saves one.
 */
export const CREDENTIAL_REGISTRY: readonly CredentialDefinition[] = [
  {
    key: "sslcommerz_store_id",
    label: "SSLCommerz store ID",
    description: "The store ID issued by SSLCommerz for this merchant account.",
    provider: "sslcommerz",
  },
  {
    key: "sslcommerz_store_password",
    label: "SSLCommerz store password",
    description: "The store password (API key) issued by SSLCommerz alongside the store ID.",
    provider: "sslcommerz",
  },
  {
    key: "sms_provider_api_key",
    label: "SMS provider API key",
    description: "API key for the SMS aggregator that will replace LoggingSmsGateway once chosen.",
    provider: "sms",
  },
  {
    key: "sms_provider_sender_id",
    label: "SMS sender ID",
    description: "The approved sender ID/masking shown to customers on received SMS.",
    provider: "sms",
  },
  {
    key: "pathao_client_id",
    label: "Pathao client ID",
    description: "OAuth client ID for the Pathao Courier Merchant API.",
    provider: "pathao",
  },
  {
    key: "pathao_client_secret",
    label: "Pathao client secret",
    description: "OAuth client secret for the Pathao Courier Merchant API.",
    provider: "pathao",
  },
  {
    key: "pathao_username",
    label: "Pathao username",
    description: "Merchant account username used alongside the client credentials.",
    provider: "pathao",
  },
  {
    key: "pathao_password",
    label: "Pathao password",
    description: "Merchant account password used alongside the client credentials.",
    provider: "pathao",
  },
  {
    key: "steadfast_api_key",
    label: "Steadfast API key",
    description: "API key for the Steadfast Courier API.",
    provider: "steadfast",
  },
  {
    key: "steadfast_api_secret",
    label: "Steadfast API secret",
    description: "API secret for the Steadfast Courier API.",
    provider: "steadfast",
  },
  {
    key: "meta_conversions_api_token",
    label: "Meta Conversions API access token",
    description: "Server-side access token for Meta's Conversions API, used to send events matched by the Pixel ID set in Settings → Tracking.",
    provider: "meta",
  },
];
