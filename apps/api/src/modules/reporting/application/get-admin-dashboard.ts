import { Inject, Injectable } from "@nestjs/common";
import type { ReportingRepository } from "../domain/ports/reporting.repository";
import type { CodDueFromCouriers, LowStockVariant } from "../domain/reporting.types";
import { dhakaDayBounds } from "./dhaka-time";
import type { ReportingConfig } from "./reporting-config";
import { REPORTING_TOKENS } from "../reporting.tokens";

export interface AdminDashboard {
  readonly todayOrderCount: number;
  readonly todayRevenuePoisha: number;
  readonly pendingConfirmationCount: number;
  readonly readyToDispatchCount: number;
  readonly codDueFromCouriers: CodDueFromCouriers;
  readonly lowStockVariants: readonly LowStockVariant[];
}

export interface GetAdminDashboardInput {
  readonly now: Date;
}

/**
 * specs/dashboard-reports.md #1. Every field is an independent read, so
 * they run concurrently with `Promise.all` rather than sequentially — none
 * of these depends on another's result.
 */
@Injectable()
export class GetAdminDashboard {
  constructor(
    @Inject(REPORTING_TOKENS.Repository) private readonly reporting: ReportingRepository,
    @Inject(REPORTING_TOKENS.Config) private readonly config: ReportingConfig
  ) {}

  async execute(input: GetAdminDashboardInput): Promise<AdminDashboard> {
    const { start, end } = dhakaDayBounds(input.now);

    const [today, pendingConfirmationCount, readyToDispatchCount, codDueFromCouriers, lowStockVariants] =
      await Promise.all([
        this.reporting.countOrdersCreatedBetween(start, end),
        this.reporting.countOrdersByStatus("pending_confirmation"),
        this.reporting.countOrdersByStatus("packed"),
        this.reporting.getCodDueFromCouriers(),
        this.reporting.getLowStockVariants(this.config.lowStockThreshold),
      ]);

    return {
      todayOrderCount: today.orderCount,
      todayRevenuePoisha: today.revenuePoisha,
      pendingConfirmationCount,
      readyToDispatchCount,
      codDueFromCouriers,
      lowStockVariants,
    };
  }
}
