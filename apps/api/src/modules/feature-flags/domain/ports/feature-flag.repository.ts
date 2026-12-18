import type { FeatureFlagOverride } from "../feature-flag.entity";

export interface FeatureFlagRepository {
  findAll(): Promise<readonly FeatureFlagOverride[]>;
  findByKey(key: string): Promise<FeatureFlagOverride | null>;
  upsert(key: string, enabled: boolean, updatedBy: string | null): Promise<FeatureFlagOverride>;
}
