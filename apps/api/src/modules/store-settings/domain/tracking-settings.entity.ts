export interface TrackingSettingsProps {
  readonly metaPixelId: string | null;
  readonly ga4MeasurementId: string | null;
  readonly trackingEnabled: boolean;
  readonly updatedAt: Date | null;
  readonly updatedBy: string | null;
}

/**
 * PRD "Settings → Tracking (R1): Meta Pixel and Conversions API, Google
 * Analytics." Scoped here to the client-side ids only (Pixel id, GA4
 * measurement id) plus the enabled toggle — the Conversions API needs a
 * server-side access token, which is a secret and belongs in the
 * encrypted `payment-credentials`-style store, not here; deferred (see
 * specs/store-settings.md's Tracking section and this change's CHANGELOG
 * entry for the explicit scope note). Storefront script injection and
 * consent-gating are a separate follow-up — no cookie-consent UI exists
 * yet to gate on.
 */
export const DEFAULT_TRACKING_SETTINGS: TrackingSettingsProps = {
  metaPixelId: null,
  ga4MeasurementId: null,
  trackingEnabled: false,
  updatedAt: null,
  updatedBy: null,
};
