"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatTaka } from "@queens-export/shared";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  getAdminDashboard,
  getSalesReport,
  type AdminDashboard,
  type SalesReportGroupBy,
  type SalesReportRow,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { AreaChart, BarList, Sparkline, formatCompactTaka, type AreaPoint, type BarRow } from "./_components/charts";
import { Icon } from "./_components/icons";
import { Badge, EmptyState, ErrorBanner, GhostButton, Panel, Skeleton, StatCard } from "./_components/ui";
import { SOURCE_LABEL } from "./orders/_components/labels";

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];

type DashboardData = {
  range: Range;
  summary: AdminDashboard;
  days: AreaPoint[];
  current: { revenue: number; orders: number };
  previous: { revenue: number; orders: number };
  channels: SalesReportRow[];
  products: SalesReportRow[];
  categories: SalesReportRow[];
};

/* ---------- Dhaka calendar helpers (the reports API speaks Dhaka dates) ---------- */

function dhakaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const dayLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const timeLabel = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

function fillDays(from: string, count: number, rows: SalesReportRow[]): SalesReportRow[] {
  const byKey = new Map(rows.map((r) => [r.key.slice(0, 10), r]));
  return Array.from({ length: count }, (_, i) => {
    const key = addDays(from, i);
    return byKey.get(key) ?? { key, label: key, orderCount: 0, itemsSold: 0, revenuePoisha: 0 };
  });
}

function totals(rows: SalesReportRow[]) {
  return rows.reduce((acc, r) => ({ revenue: acc.revenue + r.revenuePoisha, orders: acc.orders + r.orderCount }), {
    revenue: 0,
    orders: 0,
  });
}

async function loadDashboard(token: string, range: Range): Promise<DashboardData> {
  const today = dhakaToday();
  const from = addDays(today, -(range - 1));
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(range - 1));
  const report = (groupBy: SalesReportGroupBy, f = from, t = today) => getSalesReport(token, { groupBy, from: f, to: t });

  const [summary, day, prevDay, channel, product, category] = await Promise.all([
    getAdminDashboard(token),
    report("day"),
    report("day", prevFrom, prevTo),
    report("channel"),
    report("product"),
    report("category"),
  ]);

  const currentDays = fillDays(from, range, day.rows);
  const previousDays = fillDays(prevFrom, range, prevDay.rows);
  const byRevenue = (a: SalesReportRow, b: SalesReportRow) => b.revenuePoisha - a.revenuePoisha;

  return {
    range,
    summary,
    days: currentDays.map((r, i) => ({
      key: r.key,
      label: dayLabel.format(new Date(`${r.key}T00:00:00Z`)),
      value: r.revenuePoisha,
      orders: r.orderCount,
      previous: previousDays[i]?.revenuePoisha ?? 0,
    })),
    current: totals(currentDays),
    previous: totals(previousDays),
    channels: [...channel.rows].sort(byRevenue),
    products: [...product.rows].sort(byRevenue).slice(0, 5),
    categories: [...category.rows].sort(byRevenue),
  };
}

/* ---------- Delta pill ---------- */

function Delta({ current, previous, base, format, range }: { current: number; previous: number; base: number; format: (v: number) => string; range: Range }) {
  const baseline = `vs prev ${range}d`;
  if (base < 5) {
    return (
      <span>
        was <span className="tabular-nums">{format(previous)}</span> {baseline}
      </span>
    );
  }
  const change = previous === 0 ? 0 : ((current - previous) / previous) * 100;
  const rounded = Math.trunc(change);
  const tone = rounded > 0 ? "success" : rounded < 0 ? "destructive" : "neutral";
  return (
    <span className="inline-flex items-center gap-1.5">
      <Badge tone={tone}>
        <span aria-hidden="true">{rounded > 0 ? "↑" : rounded < 0 ? "↓" : "→"}</span>
        <span className="tabular-nums">{Math.abs(rounded)}%</span>
        <span className="sr-only">{rounded > 0 ? "up" : rounded < 0 ? "down" : "no change"}</span>
      </Badge>
      {baseline}
    </span>
  );
}

/* ---------- Range switch (segmented, sliding thumb) ---------- */

function RangeSwitch({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const index = RANGES.indexOf(value);
  return (
    <div role="radiogroup" aria-label="Date range" className="relative grid grid-cols-3 rounded-lg bg-foreground/[0.06] p-1">
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-md bg-card shadow-sm transition-transform duration-200 ease-out"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {RANGES.map((r) => (
        <button
          key={r}
          type="button"
          role="radio"
          aria-checked={value === r}
          onClick={() => onChange(r)}
          className={`relative z-10 min-h-[36px] rounded-md px-3 text-sm transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.97] ${
            value === r ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {r} days
        </button>
      ))}
    </div>
  );
}

/* ---------- Needs-action tile ---------- */

function ActionTile({ label, count, href, tone, unit }: { label: string; count: number; href: string; tone: "warning" | "destructive"; unit?: string }) {
  const alert = count > 0;
  return (
    <Link
      href={href}
      className={`group flex min-h-[56px] items-center gap-3 rounded-xl px-4 py-3 transition-[background-color,transform] duration-150 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
        alert ? (tone === "warning" ? "bg-warning/15 hover:bg-warning/25" : "bg-destructive/10 hover:bg-destructive/15") : "bg-foreground/[0.04] hover:bg-foreground/[0.07]"
      }`}
    >
      {alert ? (
        <Icon name="alert" className={`h-4 w-4 shrink-0 ${tone === "warning" ? "text-warning-foreground" : "text-destructive"}`} />
      ) : (
        <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-muted-foreground/40" />
      )}
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">{label}</span>
      <span className={`font-heading text-lg font-semibold tabular-nums ${alert && tone === "destructive" ? "text-destructive" : "text-foreground"}`}>
        {count}
        {unit ? <span className="sr-only"> {unit}</span> : null}
      </span>
      <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" />
    </Link>
  );
}

/* ---------- Page ---------- */

export default function DashboardPage() {
  const { accessToken } = useAuth();
  const [range, setRange] = useState<Range>(30);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<{ message: string; forbidden: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadDashboard(accessToken, range)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setUpdatedAt(new Date());
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError({
          forbidden: err instanceof ApiError && err.status === 403,
          message: err instanceof ApiError ? copyForApiError(err) : "Something went wrong, try again.",
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, range, reloadToken]);

  const retry = useCallback(() => setReloadToken((t) => t + 1), []);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Dashboard</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground" aria-live="polite">
            {loading && data ? "Updating…" : updatedAt ? `Updated ${timeLabel.format(updatedAt)}` : " "}
          </p>
        </div>
        <RangeSwitch value={range} onChange={setRange} />
      </header>

      {error && !error.forbidden ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <ErrorBanner message={error.message} />
          </div>
          <GhostButton type="button" onClick={retry}>
            Retry
          </GhostButton>
        </div>
      ) : null}

      {error?.forbidden ? (
        <EmptyState title="Reports access only" message="The dashboard is limited to Owner, Manager and Order desk accounts. Ask an Owner if you need access." />
      ) : null}

      {!data && loading ? <DashboardSkeleton /> : null}

      {data ? (
        <div className={`flex flex-col gap-5 transition-opacity duration-150 ${loading ? "opacity-60" : "opacity-100"}`} aria-busy={loading}>
          <DashboardBody data={data} />
        </div>
      ) : null}
    </div>
  );
}

function DashboardBody({ data }: { data: DashboardData }) {
  const { summary, current, previous, range } = data;
  const aov = current.orders > 0 ? Math.round(current.revenue / current.orders) : 0;
  const prevAov = previous.orders > 0 ? Math.round(previous.revenue / previous.orders) : 0;
  const lowStock = summary.lowStockVariants.length;
  const noOrders = current.orders === 0;
  const rise = "motion-safe:animate-[qe-rise_200ms_ease-out_backwards]";

  const toBars = (rows: SalesReportRow[], labelFor: (r: SalesReportRow) => string, hrefFor?: (r: SalesReportRow) => string): BarRow[] =>
    rows.map((r) => ({
      key: r.key,
      label: labelFor(r),
      value: r.revenuePoisha,
      display: formatTaka(r.revenuePoisha),
      meta: `${r.orderCount} order${r.orderCount === 1 ? "" : "s"}`,
      href: hrefFor?.(r),
    }));

  return (
    <>
      {/* KPI row */}
      <section aria-label="Key numbers" className={`grid grid-cols-2 gap-4 lg:grid-cols-4 ${rise}`}>
        <StatCard
          label="Revenue"
          value={formatCompactTaka(current.revenue)}
          hint={`${formatTaka(current.revenue)} from orders placed in the last ${range} days`}
          tone="success"
          delta={
            <div className="flex items-end justify-between gap-2">
              <Delta current={current.revenue} previous={previous.revenue} base={previous.orders} format={formatCompactTaka} range={range} />
              <span className="hidden sm:block">
                <Sparkline values={data.days.map((d) => d.value)} label={`Daily revenue, last ${range} days`} className="text-success" />
              </span>
            </div>
          }
        />
        <StatCard
          label="Orders"
          value={current.orders.toLocaleString("en-US")}
          hint={`Orders placed in the last ${range} days`}
          delta={
            <div className="flex items-end justify-between gap-2">
              <Delta current={current.orders} previous={previous.orders} base={previous.orders} format={(v) => String(v)} range={range} />
              <span className="hidden sm:block">
                <Sparkline values={data.days.map((d) => d.orders)} label={`Daily orders, last ${range} days`} className="text-foreground/60" />
              </span>
            </div>
          }
        />
        <StatCard
          label="Average order"
          value={formatTaka(aov)}
          hint="Revenue divided by orders for the selected range"
          delta={<Delta current={aov} previous={prevAov} base={previous.orders} format={formatTaka} range={range} />}
        />
        <StatCard
          label="COD due"
          value={formatCompactTaka(summary.codDueFromCouriers.amountPoisha)}
          hint="Cash on delivery collected by couriers and not yet paid to the store"
          href="/orders?status=dispatched"
          delta={
            <span className="tabular-nums">
              {summary.codDueFromCouriers.orderCount} order{summary.codDueFromCouriers.orderCount === 1 ? "" : "s"} with couriers
            </span>
          }
        />
      </section>

      {/* Needs action */}
      <section aria-labelledby="needs-action" className={rise}>
        <h2 id="needs-action" className="sr-only">
          Needs action
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          <ActionTile label="Pending confirmation" count={summary.pendingConfirmationCount} href="/orders?status=pending_confirmation&sort=oldest" tone="warning" />
          <ActionTile label="Ready to dispatch" count={summary.readyToDispatchCount} href="/orders?status=packed" tone="warning" />
          <ActionTile label="Low stock" count={lowStock} href="#low-stock" tone="destructive" unit="variants" />
        </div>
      </section>

      {/* Main chart */}
      <Panel
        title="Revenue"
        description={noOrders ? undefined : `${formatTaka(current.revenue)} · ${current.orders} orders`}
        actions={
          <div className="flex items-center gap-4 text-xs text-muted-foreground" aria-hidden="true">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-primary" /> This period
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-[1.5px] border-dashed border-muted-foreground/60" /> Previous
            </span>
          </div>
        }
      >
        {noOrders ? (
          <EmptyState title={`No orders in the last ${range} days yet`} message="New orders will show here." />
        ) : (
          <AreaChart
            key={range}
            points={data.days}
            formatValue={formatTaka}
            formatTick={formatCompactTaka}
            lastIncomplete
            previousLabel={`Previous ${range}d`}
            summary={`Revenue by day for the last ${range} days: ${formatTaka(current.revenue)} total from ${current.orders} orders, compared with ${formatTaka(previous.revenue)} the previous ${range} days.`}
          />
        )}
      </Panel>

      {/* Breakdowns */}
      {!noOrders ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Panel title="Sales by channel">
            <BarList
              key={`c-${range}`}
              label={`Revenue by sales channel, last ${range} days`}
              rows={toBars(data.channels, (r) => SOURCE_LABEL[r.key as keyof typeof SOURCE_LABEL] ?? r.label)}
            />
          </Panel>
          <Panel title="Top products">
            <BarList
              key={`p-${range}`}
              ranked
              label={`Top five products by revenue, last ${range} days`}
              rows={toBars(data.products, (r) => r.label, (r) => `/products/${r.key}`)}
            />
          </Panel>
          <Panel title="Sales by category">
            <BarList key={`g-${range}`} label={`Revenue by category, last ${range} days`} rows={toBars(data.categories, (r) => r.label)} />
          </Panel>
        </div>
      ) : null}

      {/* Low stock */}
      <div id="low-stock" className="scroll-mt-24">
        <Panel title="Low stock" flush>
          {lowStock === 0 ? (
            <div className="px-6 pb-6">
              <p className="text-sm text-muted-foreground">Variants running low will be listed here so you can restock in time.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <caption className="sr-only">Low-stock variants</caption>
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th scope="col" className="h-10 border-b border-border px-6 text-left font-medium">Product</th>
                  <th scope="col" className="hidden h-10 border-b border-border px-4 text-left font-medium sm:table-cell">SKU</th>
                  <th scope="col" className="h-10 border-b border-border px-6 text-right font-medium">Left</th>
                </tr>
              </thead>
              <tbody>
                {summary.lowStockVariants.map((v) => (
                  <tr key={v.variantId} className="border-b border-border transition-colors duration-150 last:border-0 hover:bg-foreground/[0.03]">
                    <td className="h-11 px-6">
                      <Link href={`/products/${v.productId}`} className="font-medium text-foreground hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                        {v.productTitleEn ?? v.productTitleBn ?? v.sku}
                      </Link>
                      <span className="ml-2 text-muted-foreground">
                        {v.size} · {v.colour}
                      </span>
                    </td>
                    <td className="hidden h-11 px-4 tabular-nums text-muted-foreground sm:table-cell">{v.sku}</td>
                    <td className="h-11 px-6 text-right">
                      <Badge tone={v.available === 0 ? "destructive" : "warning"}>
                        <span className="tabular-nums">{v.available}</span> left
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-5" role="status" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/5 sm:p-6">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="mt-3 h-7 w-28" />
            <Skeleton className="mt-4 h-4 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
      <div className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-foreground/5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-6 h-[220px] w-full" />
      </div>
    </div>
  );
}

