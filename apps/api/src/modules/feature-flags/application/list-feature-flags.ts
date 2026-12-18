import { Inject, Injectable } from "@nestjs/common";
import type { FeatureFlagDefinition } from "../domain/feature-flag-registry";
import type { FeatureFlagRepository } from "../domain/ports/feature-flag.repository";
import { FEATURE_FLAGS_TOKENS } from "../feature-flags.tokens";

export interface FeatureFlagView {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly updatedAt: string | null;
  readonly updatedBy: string | null;
}

/** specs/feature-flags.md #2: registry defaults merged with any stored override. */
@Injectable()
export class ListFeatureFlags {
  constructor(
    @Inject(FEATURE_FLAGS_TOKENS.Repository) private readonly repository: FeatureFlagRepository,
    @Inject(FEATURE_FLAGS_TOKENS.Registry) private readonly registry: readonly FeatureFlagDefinition[]
  ) {}

  async execute(): Promise<readonly FeatureFlagView[]> {
    const overrides = await this.repository.findAll();
    const overrideByKey = new Map(overrides.map((override) => [override.key, override.toProps()]));

    return this.registry.map((definition) => {
      const override = overrideByKey.get(definition.key);
      return {
        key: definition.key,
        label: definition.label,
        description: definition.description,
        enabled: override?.enabled ?? definition.defaultEnabled,
        updatedAt: override?.updatedAt.toISOString() ?? null,
        updatedBy: override?.updatedBy ?? null,
      };
    });
  }
}
