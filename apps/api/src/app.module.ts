import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { validateEnv } from "./config/env.validation";
import { SharedModule } from "./modules/shared/shared.module";
import { HealthModule } from "./modules/health/health.module";
import { IdentityModule } from "./modules/identity/identity.module";
import { CatalogModule } from "./modules/catalog/catalog.module";
import { CustomersModule } from "./modules/customers/customers.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { OrderingModule } from "./modules/ordering/ordering.module";
import { ReleasesModule } from "./modules/releases/releases.module";
import { FeatureFlagsModule } from "./modules/feature-flags/feature-flags.module";
import { CourierModule } from "./modules/courier/courier.module";
import { StoreSettingsModule } from "./modules/store-settings/store-settings.module";
import { ReportingModule } from "./modules/reporting/reporting.module";
import { ContentModule } from "./modules/content/content.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    SharedModule,
    HealthModule,
    IdentityModule,
    CatalogModule,
    CustomersModule,
    InventoryModule,
    OrderingModule,
    ReleasesModule,
    FeatureFlagsModule,
    CourierModule,
    StoreSettingsModule,
    ReportingModule,
    ContentModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
