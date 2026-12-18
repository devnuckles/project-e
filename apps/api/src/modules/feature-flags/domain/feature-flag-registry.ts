export interface FeatureFlagDefinition {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly defaultEnabled: boolean;
}

/**
 * specs/feature-flags.md #1: a flag only exists once a feature registers it
 * here — PUT /admin/feature-flags/:key 404s for any key not listed, it is
 * never created on the fly. Empty today; the first entries arrive with
 * whichever feature needs an Owner-toggleable on/off switch next (the
 * spec's own example: specs/courier-booking.md's Pathao/Steadfast choice).
 */
export const FEATURE_FLAG_REGISTRY: readonly FeatureFlagDefinition[] = [];
