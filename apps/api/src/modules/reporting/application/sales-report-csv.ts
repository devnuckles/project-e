import type { SalesReportRow } from "../domain/reporting.types";

const HEADER = ["key", "label", "order_count", "items_sold", "revenue_poisha"] as const;

/**
 * RFC 4180 field escaping, plus a defensive leading `'` on any value a
 * spreadsheet would otherwise interpret as a formula (specs/dashboard-
 * reports.md "Edge cases" — labels come from staff-entered Catalog data,
 * not raw customer input, but the guard costs nothing to keep in either
 * case).
 */
function escapeCsvField(value: string): string {
  const guarded = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

/** specs/dashboard-reports.md #3: the same aggregation as the JSON endpoint, formatted as a downloadable CSV file. */
export function buildSalesReportCsv(rows: readonly SalesReportRow[]): string {
  const lines = [HEADER.join(",")];
  for (const row of rows) {
    lines.push(
      [
        escapeCsvField(row.key),
        escapeCsvField(row.label),
        String(row.orderCount),
        String(row.itemsSold),
        String(row.revenuePoisha),
      ].join(",")
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}
