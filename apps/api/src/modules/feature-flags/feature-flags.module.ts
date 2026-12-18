import { forwardRef, Module, type Provider } from "@nestjs/common";
import type { Pool } from "pg";
import { IdentityModule } from "../identity/identity.module";
import { PG_POOL } from "../shared/infrastructure/pg-pool.provider";
import { FeatureFlagGate } from "./application/feature-flag-gate";
import { ListFeatureFlags } from "./application/list-feature-flags";
import { SetFeatureFlag } from "./application/set-feature-flag";
import { FEATURE_FLAG_REGISTRY } from "./domain/feature-flag-registry";
import { FEATURE_FLAGS_TOKENS } from "./feature-flags.tokens";
import { PgFeatureFlagRepository } from "./infrastructure/pg-feature-flag.repository";
import { FeatureFlagsAdminController } from "./interface/feature-flags-admin.controller";

const repositoryProvider: Provider = {
  provide: FEATURE_FLAGS_TOKENS.Repository,
  useFactory: (pool: Pool) => new PgFeatureFlagRepository(pool),
  inject: [PG_POOL],
};

/**
 * specs/feature-flags.md. Exports FEATURE_FLAGS_TOKENS.Reader (bound to
 * FeatureFlagGate) so a consuming module (Ordering's guest-checkout check,
 * Identity's customer-OTP-login check, and a future courier-booking module
 * reading specs/courier-booking.md's Pathao/Steadfast toggle) depends on
 * the FeatureFlagReader port, not this module's concrete class.
 */
@Module({
  imports: [forwardRef(() => IdentityModule)],
  controllers: [FeatureFlagsAdminController],
  providers: [
    repositoryProvider,
    { provide: FEATURE_FLAGS_TOKENS.Registry, useValue: FEATURE_FLAG_REGISTRY },
    ListFeatureFlags,
    SetFeatureFlag,
    FeatureFlagGate,
    { provide: FEATURE_FLAGS_TOKENS.Reader, useExisting: FeatureFlagGate },
  ],
  exports: [FEATURE_FLAGS_TOKENS.Reader],
})
export class FeatureFlagsModule {}
