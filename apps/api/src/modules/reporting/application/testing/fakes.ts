import type { OrderStatus } from "../../../ordering/domain/ordering.types";
import type { ReportingRepository } from "../../domain/ports/reporting.repository";
import type {
  CodDueFromCouriers,
  LowStockVariant,
  SalesReportFilter,
  SalesReportRow,
  TodayOrderStats,
} from "../../domain/reporting.types";

/**
 * In-memory stand-in driven entirely by pre-seeded return values rather
 * than replaying the real SQL — the use cases above (`GetAdminDashboard`/
 * `GetSalesReport`) contain no aggregation logic of their own to verify
 * against a fixture (that logic lives in `PgReportingRepository`'s SQL,
 * which isn't unit-testable without a real Postgres); this fake only needs
 * to prove the use cases call the right methods with the right arguments
 * and assemble the result correctly. Same precedent as every other
 * module's `testing/fakes.ts`.
 */
export class FakeReportingRepository implements ReportingRepository {
  todayStats: TodayOrderStats = { orderCount: 0, revenuePoisha: 0 };
  statusCounts = new Map<OrderStatus, number>();
  codDue: CodDueFromCouriers = { orderCount: 0, amountPoisha: 0 };
  lowStock: readonly LowStockVariant[] = [];
  salesRows: readonly SalesReportRow[] = [];

  /** Captured for assertions on what the use case actually asked for. */
  lastCreatedBetween: { start: Date; end: Date } | null = null;
  lastSalesFilter: SalesReportFilter | null = null;
  lastLowStockThreshold: number | null = null;

  async countOrdersCreatedBetween(start: Date, end: Date): Promise<TodayOrderStats> {
    this.lastCreatedBetween = { start, end };
    return this.todayStats;
  }

  async countOrdersByStatus(status: OrderStatus): Promise<number> {
    return this.statusCounts.get(status) ?? 0;
  }

  async getCodDueFromCouriers(): Promise<CodDueFromCouriers> {
    return this.codDue;
  }

  async getLowStockVariants(threshold: number): Promise<readonly LowStockVariant[]> {
    this.lastLowStockThreshold = threshold;
    return this.lowStock;
  }

  async getSalesReport(filter: SalesReportFilter): Promise<readonly SalesReportRow[]> {
    this.lastSalesFilter = filter;
    return this.salesRows;
  }
}
