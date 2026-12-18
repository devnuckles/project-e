/** specs/dashboard-reports.md #2: the four groupings the Sales report supports. */
export const SALES_REPORT_GROUP_BYS = ["day", "category", "product", "channel"] as const;
export type SalesReportGroupBy = (typeof SALES_REPORT_GROUP_BYS)[number];

/** One aggregated row of the Sales report, for any of the four groupings. */
export interface SalesReportRow {
  /** Stable grouping key — an ISO date for `day`, a category/product id for those groupings, the raw `source` value for `channel`. */
  readonly key: string;
  /** Human-readable label — for `channel` this is the raw source value too; the admin UI already has its own source→label map (same one `orders` list page uses). */
  readonly label: string;
  readonly orderCount: number;
  readonly itemsSold: number;
  /** specs/dashboard-reports.md "Data and API": sum of order_items.line_total_poisha — item-level revenue, deliberately excluding delivery charge/discount so all four groupings compute the same way. */
  readonly revenuePoisha: number;
}

export interface SalesReportFilter {
  readonly groupBy: SalesReportGroupBy;
  /** Inclusive start of the Dhaka calendar-day range, as a UTC instant (see dhaka-time.ts). */
  readonly from: Date;
  /** Exclusive end (the instant after the last included Dhaka day), as a UTC instant. */
  readonly toExclusive: Date;
}

export interface CodDueFromCouriers {
  readonly orderCount: number;
  readonly amountPoisha: number;
}

export interface LowStockVariant {
  readonly variantId: string;
  readonly productId: string;
  readonly sku: string;
  readonly size: string;
  readonly colour: string;
  readonly productTitleEn: string | null;
  readonly productTitleBn: string | null;
  readonly available: number;
}

export interface TodayOrderStats {
  readonly orderCount: number;
  readonly revenuePoisha: number;
}
