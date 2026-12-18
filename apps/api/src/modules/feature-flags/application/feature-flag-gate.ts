import { Inject, Injectable } from "@nestjs/common";
import type { FeatureFlagDefinition } from "../domain/feature-flag-registry";
import type { FeatureFlagReader } from "../domain/ports/feature-flag-reader";
import type { FeatureFlagRepository } from "../domain/ports/feature-flag.repository";
import { FEATURE_FLAGS_TOKENS } from "../feature-flags.tokens";

/**
 * specs/feature-flags.md #4: the one way any other module reads a flag.
 * Throws for a key that was never registered — that's a programming bug,
 * not a runtime condition. Returns the registry default for a registered
 * key with no stored override yet — that's expected, not an error.
 */
@Injectable()
export class FeatureFlagGate implements FeatureFlagReader {
  constructor(
    @Inject(FEATURE_FLAGS_TOKENS.Repository) private readonly repository: FeatureFlagRepository,
    @Inject(FEATURE_FLAGS_TOKENS.Registry) private readonly registry: readonly FeatureFlagDefinition[]
  ) {}

  async isEnabled(key: string): Promise<boolean> {
    const definition = this.registry.find((candidate) => candidate.key === key);
    if (!definition) {
      throw new Error(`Unregistered feature flag: "${key}". Add it to FEATURE_FLAG_REGISTRY first.`);
    }

    const override = await this.repository.findByKey(key);
    return override?.enabled ?? definition.defaultEnabled;
  }
}
