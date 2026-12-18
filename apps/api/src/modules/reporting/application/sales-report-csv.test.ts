import { describe, expect, test } from "bun:test";
import { buildSalesReportCsv } from "./sales-report-csv";
import type { SalesReportRow } from "../domain/reporting.types";

describe("buildSalesReportCsv", () => {
  test("empty rows produce a header-only file", () => {
    const csv = buildSalesReportCsv([]);
    expect(csv).toBe("key,label,order_count,items_sold,revenue_poisha\r\n");
  });

  test("one row per data row, in order", () => {
    const rows: SalesReportRow[] = [
      { key: "2026-12-18", label: "2026-12-18", orderCount: 3, itemsSold: 5, revenuePoisha: 450_000 },
      { key: "2026-12-19", label: "2026-12-19", orderCount: 1, itemsSold: 1, revenuePoisha: 90_000 },
    ];
    const csv = buildSalesReportCsv(rows);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("key,label,order_count,items_sold,revenue_poisha");
    expect(lines[1]).toBe("2026-12-18,2026-12-18,3,5,450000");
    expect(lines[2]).toBe("2026-12-19,2026-12-19,1,1,90000");
  });

  test("quotes a label containing a comma or quote", () => {
    const rows: SalesReportRow[] = [
      { key: "cat-1", label: 'Jeans, "Classic"', orderCount: 1, itemsSold: 1, revenuePoisha: 10_000 },
    ];
    const csv = buildSalesReportCsv(rows);
    expect(csv).toContain('"Jeans, ""Classic"""');
  });

  test("guards a label starting with a formula-triggering character", () => {
    const rows: SalesReportRow[] = [
      { key: "cat-2", label: "=SUM(A1:A2)", orderCount: 1, itemsSold: 1, revenuePoisha: 10_000 },
    ];
    const csv = buildSalesReportCsv(rows);
    expect(csv).toContain("'=SUM(A1:A2)");
  });

  test("preserves Bangla text unescaped when it needs no quoting", () => {
    const rows: SalesReportRow[] = [
      { key: "cat-3", label: "জিন্স", orderCount: 2, itemsSold: 4, revenuePoisha: 20_000 },
    ];
    const csv = buildSalesReportCsv(rows);
    expect(csv).toContain("জিন্স");
  });
});
