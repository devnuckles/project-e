/** What any other module depends on to read a flag — see FeatureFlagGate for the real implementation. */
export interface FeatureFlagReader {
  isEnabled(key: string): Promise<boolean>;
}
