"use client";

import { useEffect, useState } from "react";
import { formatTaka } from "@queens-export/shared";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  downloadSalesReportCsv,
  getSalesReport,
  SALES_REPORT_GROUP_BYS,
  type SalesReport,
  type SalesReportGroupBy,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { EmptyState, ErrorBanner, GhostButton, LoadingState, PageHeading, Panel, PrimaryButton } from "../../_components/ui";

const GROUP_BY_LABEL: Record<SalesReportGroupBy, string> = {
  day: "Day",
  category: "Category",
  product: "Product",
  channel: "Channel",
};

// ordering.types.ts's ORDER_SOURCES, backend-only — redeclared client-side,
// same precedent as the orders list page's own SOURCE_LABEL.
const CHANNEL_LABEL: Record<string, string> = {
  website: "Website",
  messenger: "Messenger",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  ai_agent: "AI agent",
  staff: "Staff",
};

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

type LoadState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; report: SalesReport };

export default function SalesReportPage() {
  const { accessToken } = useAuth();
  const [groupBy, setGroupBy] = useState<SalesReportGroupBy>("day");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    getSalesReport(accessToken, { groupBy, from: from || undefined, to: to || undefined })
      .then((report) => {
        if (cancelled) return;
        setState({ status: "ready", report });
        // Reflect the server-resolved default range back into the pickers
        // the first time through, so "last 30 days" is visible, not blank.
        setFrom((current) => current || report.from);
        setTo((current) => current || report.to);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForApiError(error, "reports") : "Something went wrong, try again.",
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `from`/`to` are intentionally only applied on explicit "Apply" (reloadToken), not on every keystroke.
  }, [accessToken, groupBy, reloadToken]);

  async function handleDownloadCsv() {
    if (!accessToken) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const blob = await downloadSalesReportCsv(accessToken, { groupBy, from: from || undefined, to: to || undefined });
      triggerBrowserDownload(blob, `sales-${groupBy}-${from || "start"}-to-${to || "today"}.csv`);
    } catch (error) {
      setDownloadError(error instanceof ApiError ? copyForApiError(error, "reports") : "Something went wrong, try again.");
    } finally {
      setDownloading(false);
    }
  }

  const maxRevenue = state.status === "ready" ? Math.max(1, ...state.report.rows.map((r) => r.revenuePoisha)) : 1;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Sales report" subtitle="Revenue, orders and items sold by day, category, product or channel." />

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
        <label className="flex flex-col gap-1.5 text-left">
          <span className="text-xs font-medium text-muted-foreground">Group by</span>
          <select
            value={groupBy}
            onChange={(event) => setGroupBy(event.target.value as SalesReportGroupBy)}
            className="min-h-[44px] rounded-lg border border-border bg-card px-4 py-3 text-base text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
          >
            {SALES_REPORT_GROUP_BYS.map((option) => (
              <option key={option} value={option}>
                {GROUP_BY_LABEL[option]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-left">
          <span className="text-xs font-medium text-muted-foreground">From</span>
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="min-h-[44px] rounded-lg border border-border bg-card px-4 py-3 text-base text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-left">
          <span className="text-xs font-medium text-muted-foreground">To</span>
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="min-h-[44px] rounded-lg border border-border bg-card px-4 py-3 text-base text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
          />
        </label>

        <GhostButton type="button" onClick={() => setReloadToken((t) => t + 1)}>
          Apply
        </GhostButton>

        <div className="ml-auto flex flex-col items-end gap-2">
          {downloadError ? <ErrorBanner message={downloadError} /> : null}
          <PrimaryButton type="button" pending={downloading} onClick={handleDownloadCsv}>
            Download CSV
          </PrimaryButton>
        </div>
      </div>

      {state.status === "loading" ? <LoadingState label="Loading report…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm font-semibold text-foreground">Reports access only</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Sales reports are limited to Owner, Manager and Order desk accounts. Ask an Owner if you need access.
          </p>
        </div>
      ) : null}

      {state.status === "error" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={state.message} />
          <GhostButton type="button" onClick={() => setReloadToken((t) => t + 1)}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {state.status === "ready" && state.report.rows.length === 0 ? (
        <EmptyState title="No sales in this range" message="Try a wider date range or a different grouping." />
      ) : null}

      {state.status === "ready" && state.report.rows.length > 0 ? (
        <Panel>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                <th className="py-2 pr-3 font-medium">{GROUP_BY_LABEL[state.report.groupBy]}</th>
                <th className="py-2 pr-3 text-right font-medium">Orders</th>
                <th className="hidden py-2 pr-3 text-right font-medium sm:table-cell">Items sold</th>
                <th className="py-2 pr-3 text-right font-medium">Revenue</th>
                <th className="hidden py-2 font-medium sm:table-cell"><span className="sr-only">Share</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {state.report.rows.map((row) => (
                <tr key={row.key}>
                  <td className="py-3 pr-3 text-foreground">
                    {state.report.groupBy === "channel" ? (CHANNEL_LABEL[row.key] ?? row.label) : row.label}
                  </td>
                  <td className="py-3 pr-3 text-right tabular-nums text-foreground">{row.orderCount}</td>
                  <td className="hidden py-3 pr-3 text-right tabular-nums text-foreground sm:table-cell">{row.itemsSold}</td>
                  <td className="py-3 pr-3 text-right font-medium tabular-nums text-foreground">{formatTaka(row.revenuePoisha)}</td>
                  <td className="hidden py-3 sm:table-cell">
                    <div className="h-2 w-28 rounded-full bg-muted">
                      <div
                        className="h-2 rounded-full bg-foreground/70"
                        style={{ width: `${Math.max(4, (row.revenuePoisha / maxRevenue) * 100)}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
    </div>
  );
}
