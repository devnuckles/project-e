import { Module, type Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Pool } from "pg";
import { IdentityModule } from "../identity/identity.module";
import { PG_POOL } from "../shared/infrastructure/pg-pool.provider";
import { GetAdminDashboard } from "./application/get-admin-dashboard";
import { GetSalesReport } from "./application/get-sales-report";
import type { ReportingConfig } from "./application/reporting-config";
import { PgReportingRepository } from "./infrastructure/pg-reporting.repository";
import { ReportsAdminController } from "./interface/reports-admin.controller";
import { REPORTING_TOKENS } from "./reporting.tokens";

const reportingConfigProvider: Provider = {
  provide: REPORTING_TOKENS.Config,
  inject: [ConfigService],
  useFactory: (config: ConfigService): ReportingConfig => ({
    lowStockThreshold: Number(config.get("REPORTING_LOW_STOCK_THRESHOLD", "5")),
  }),
};

const reportingRepositoryProvider: Provider = {
  provide: REPORTING_TOKENS.Repository,
  useFactory: (pool: Pool) => new PgReportingRepository(pool),
  inject: [PG_POOL],
};

/**
 * specs/dashboard-reports.md. Only imports `IdentityModule` (for
 * `JwtAuthGuard`/`RolesGuard`, required by any module whose controllers use
 * them — see courier.module.ts's own docblock for the "forgetting this
 * fails the whole app at boot" lesson this codebase already learned once).
 * Deliberately does not import Ordering/Inventory/Courier/Catalog's
 * modules: `PgReportingRepository` reads their tables directly and never
 * calls any of their use cases in-process, same precedent as Inventory's
 * `PgVariantIdentityReader` reading Catalog's `product_variants` without
 * importing `CatalogModule`.
 */
@Module({
  imports: [IdentityModule],
  controllers: [ReportsAdminController],
  providers: [reportingConfigProvider, reportingRepositoryProvider, GetAdminDashboard, GetSalesReport],
})
export class ReportingModule {}
