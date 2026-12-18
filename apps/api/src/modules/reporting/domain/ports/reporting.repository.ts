import type { OrderStatus } from "../../../ordering/domain/ordering.types";
import type {
  CodDueFromCouriers,
  LowStockVariant,
  SalesReportFilter,
  SalesReportRow,
  TodayOrderStats,
} from "../reporting.types";

/**
 * specs/dashboard-reports.md "Data and API". Read-only: every method here
 * is a plain aggregate query against tables Ordering/Inventory/Courier/
 * Catalog already own — Reporting owns no table of its own and never
 * mutates anything, so (unlike every other repository port in this
 * codebase) there is no insert/update/transition method on this interface.
 */
export interface ReportingRepository {
  /** specs/dashboard-reports.md #1: orders created within `[start, end)`. */
  countOrdersCreatedBetween(start: Date, end: Date): Promise<TodayOrderStats>;

  countOrdersByStatus(status: OrderStatus): Promise<number>;

  /** specs/dashboard-reports.md #1: bookings whose order is currently `dispatched`. */
  getCodDueFromCouriers(): Promise<CodDueFromCouriers>;

  /** specs/dashboard-reports.md #1: variants with `on_hand - reserved < threshold`, lowest-available-first. */
  getLowStockVariants(threshold: number): Promise<readonly LowStockVariant[]>;

  /** specs/dashboard-reports.md #2/#3: the Sales report's aggregation, shared by both the JSON and CSV endpoints. */
  getSalesReport(filter: SalesReportFilter): Promise<readonly SalesReportRow[]>;
}
