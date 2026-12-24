"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatTaka } from "@queens-export/shared";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  bulkBookCourier,
  listAdminOrders,
  ORDER_SOURCES,
  ORDER_STATUSES,
  type AdminOrder,
  type BulkBookCourierResult,
  type OrderSource,
  type OrderStatus,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import {
  Badge,
  BUTTON_CLASSES,
  DataTable,
  Drawer,
  EmptyState,
  ErrorBanner,
  GhostButton,
  LoadingState,
  PageHeading,
  Pagination,
  Panel,
  PrimaryButton,
  type Column,
} from "../_components/ui";
import { PAYMENT_METHOD_SHORT, RISK_FLAG_LABEL, RISK_FLAG_SHORT, SOURCE_LABEL } from "./_components/labels";
import { OrderStatusBadge } from "./_components/status-badge";
import { Icon } from "../_components/icons";

const PAGE_SIZE = 25;

const STATUS_OPTIONS: readonly { value: "" | OrderStatus; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "pending_confirmation", label: "Pending confirmation" },
  { value: "confirmed", label: "Confirmed" },
  { value: "packed", label: "Packed" },
  { value: "dispatched", label: "Dispatched" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refused", label: "Refused" },
  { value: "exchange", label: "Exchange" },
];

const CONTROL =
  "min-h-[44px] rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20";

function parseStatus(value: string | null): "" | OrderStatus {
  return value && (ORDER_STATUSES as readonly string[]).includes(value) ? (value as OrderStatus) : "";
}

function parseSource(value: string | null): "" | OrderSource {
  return value && (ORDER_SOURCES as readonly string[]).includes(value) ? (value as OrderSource) : "";
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default function OrdersListPage() {
  const { accessToken } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Filters live in the URL so a filtered view can be bookmarked, shared and
  // survives the back button (the dashboard tiles link straight into them).
  const statusFilter = parseStatus(searchParams.get("status"));
  const sourceFilter = parseSource(searchParams.get("source"));
  const sort: "newest" | "oldest" = searchParams.get("sort") === "oldest" ? "oldest" : "newest";
  const query = searchParams.get("q") ?? "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  const [searchInput, setSearchInput] = useState(query);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBooking, setBulkBooking] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkResults, setBulkResults] = useState<BulkBookCourierResult[] | null>(null);

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      // Any filter change goes back to the first page.
      if (!("page" in changes)) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  // Debounce typing into the URL.
  useEffect(() => {
    if (searchInput.trim() === query) return;
    const timer = window.setTimeout(() => updateParams({ q: searchInput.trim() || null }), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, query, updateParams]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    listAdminOrders(accessToken, {
      status: statusFilter || undefined,
      source: sourceFilter || undefined,
      search: query || undefined,
      sort,
    })
      .then((result) => {
        if (!cancelled) setOrders(result);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? copyForApiError(err, "orders") : "Something went wrong, try again.");
        setOrders(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, statusFilter, sourceFilter, query, sort, reloadToken]);

  const totalPages = orders ? Math.max(1, Math.ceil(orders.length / PAGE_SIZE)) : 1;
  const currentPage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () => (orders ? orders.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) : []),
    [orders, currentPage]
  );

  const queueViewActive = statusFilter === "pending_confirmation" && sort === "oldest";

  function toggleSelected(orderId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  }

  async function handleBulkBookCourier() {
    if (!accessToken || selectedIds.size === 0) return;
    setBulkBooking(true);
    setBulkError(null);
    setBulkResults(null);
    try {
      const results = await bulkBookCourier(accessToken, [...selectedIds]);
      setBulkResults(results);
      setSelectedIds(new Set());
      setReloadToken((t) => t + 1);
    } catch (err) {
      setBulkError(err instanceof ApiError ? copyForApiError(err, "courier") : "Something went wrong, try again.");
    } finally {
      setBulkBooking(false);
    }
  }

  const columns: Column<AdminOrder>[] = [
    {
      key: "order",
      header: "Order",
      cell: (order) => (
        <span className="flex flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{order.orderNumber}</span>
            {order.aiDraft ? <Badge tone="info">AI draft</Badge> : null}
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {dateFormat.format(new Date(order.createdAt))} · {SOURCE_LABEL[order.source]}
          </span>
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (order) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate">{order.customerName}</span>
          <span className="text-xs tabular-nums text-muted-foreground">{order.customerPhone}</span>
        </span>
      ),
    },
    {
      key: "district",
      header: "District",
      cell: (order) => order.district,
      hideOnMobile: true,
      className: "hidden lg:table-cell",
    },
    {
      key: "items",
      header: "Items",
      align: "right",
      cell: (order) => order.items.reduce((sum, item) => sum + item.quantity, 0),
      hideOnMobile: true,
    },
    {
      key: "payment",
      header: "Payment",
      cell: (order) => PAYMENT_METHOD_SHORT[order.paymentMethod],
      className: "hidden xl:table-cell",
      hideOnMobile: true,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      cell: (order) => <span className="font-medium tabular-nums">{formatTaka(order.totalPoisha)}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (order) => <OrderStatusBadge status={order.status} />,
    },
    {
      key: "risk",
      header: "Risk",
      cell: (order) =>
        order.riskFlags.length > 0 ? (
          <span className="flex flex-wrap gap-1">
            {order.riskFlags.map((flag) => (
              <span key={flag} title={RISK_FLAG_LABEL[flag]}>
                <Badge tone="destructive">{RISK_FLAG_SHORT[flag]}</Badge>
              </span>
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];

  const hasPacked = pageRows.some((order) => order.status === "packed");

  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (statusFilter)
    chips.push({ key: "status", label: STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label ?? statusFilter, clear: () => updateParams({ status: null }) });
  if (sourceFilter) chips.push({ key: "source", label: SOURCE_LABEL[sourceFilter], clear: () => updateParams({ source: null }) });
  if (sort === "oldest") chips.push({ key: "sort", label: "Oldest first", clear: () => updateParams({ sort: null }) });
  if (query)
    chips.push({
      key: "q",
      label: `“${query}”`,
      clear: () => {
        setSearchInput("");
        updateParams({ q: null });
      },
    });
  const activeFilterCount = chips.filter((chip) => chip.key !== "q").length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Orders"
        actions={
          <button
            type="button"
            onClick={() =>
              queueViewActive
                ? updateParams({ status: null, sort: null })
                : updateParams({ status: "pending_confirmation", sort: "oldest" })
            }
            aria-pressed={queueViewActive}
            className={`inline-flex min-h-[44px] items-center rounded-lg border px-4 text-sm font-semibold shadow-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              queueViewActive ? "border-foreground/30 bg-foreground/[0.07] text-foreground" : "border-border bg-card text-foreground hover:bg-muted"
            }`}
          >
            Confirmation queue
          </button>
        }
      />

      <div className="flex flex-col gap-3">
        <div className="flex gap-3">
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search order number, phone or name"
            aria-label="Search orders"
            className={`${CONTROL} min-w-0 flex-1`}
          />
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            aria-haspopup="dialog"
            className={BUTTON_CLASSES.secondary}
          >
            <Icon name="filter" className="h-4 w-4" />
            Filter
            {activeFilterCount > 0 ? (
              <span className="rounded-full bg-foreground px-1.5 text-xs tabular-nums text-card">{activeFilterCount}</span>
            ) : null}
          </button>
        </div>
        {chips.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((chip) => (
              <li key={chip.key}>
                <button
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-foreground/[0.06] pl-3 pr-2 text-sm text-foreground transition-[background-color,transform] duration-150 hover:bg-foreground/10 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {chip.label}
                  <Icon name="close" className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="sr-only">Remove filter</span>
                </button>
              </li>
            ))}
            {chips.length > 1 ? (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    updateParams({ status: null, source: null, sort: null, q: null });
                  }}
                  className="min-h-[32px] px-2 text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  Clear all
                </button>
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filter orders">
        <div className="flex flex-col gap-6">
          <FilterGroup
            legend="Status"
            name="status"
            value={statusFilter}
            options={STATUS_OPTIONS}
            onChange={(value) => updateParams({ status: value || null })}
          />
          <FilterGroup
            legend="Source"
            name="source"
            value={sourceFilter}
            options={[{ value: "", label: "All sources" }, ...ORDER_SOURCES.map((s) => ({ value: s, label: SOURCE_LABEL[s] }))]}
            onChange={(value) => updateParams({ source: value || null })}
          />
          <FilterGroup
            legend="Sort"
            name="sort"
            value={sort}
            options={[
              { value: "newest", label: "Newest first" },
              { value: "oldest", label: "Oldest first" },
            ]}
            onChange={(value) => updateParams({ sort: value === "oldest" ? "oldest" : null })}
          />
          <PrimaryButton type="button" onClick={() => setFiltersOpen(false)}>
            Show {orders?.length ?? 0} orders
          </PrimaryButton>
        </div>
      </Drawer>

      {bulkResults ? (
        <Panel title={`Booked ${bulkResults.filter((r) => r.success).length} of ${bulkResults.length} orders`}>
          <ul className="flex flex-col gap-1 text-sm">
            {bulkResults.map((result) => (
              <li key={result.orderId} className={result.success ? "text-foreground" : "text-destructive"}>
                {result.success
                  ? `${result.orderId}: booked (${result.consignmentId ?? "consignment pending"})`
                  : `${result.orderId}: ${result.error}`}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {selectedIds.size > 0 ? (
        <div className="sticky top-16 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-md">
          <p className="mr-auto text-sm font-medium text-foreground">
            {selectedIds.size} packed order{selectedIds.size === 1 ? "" : "s"} selected
          </p>
          {bulkError ? (
            <div className="basis-full">
              <ErrorBanner message={bulkError} />
            </div>
          ) : null}
          <GhostButton type="button" onClick={() => setSelectedIds(new Set())} disabled={bulkBooking}>
            Clear
          </GhostButton>
          <PrimaryButton type="button" pending={bulkBooking} onClick={handleBulkBookCourier}>
            Book courier
          </PrimaryButton>
        </div>
      ) : null}

      {loading ? <LoadingState label="Loading orders…" rows={8} /> : null}

      {!loading && error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={error} />
          <GhostButton type="button" onClick={() => setReloadToken((t) => t + 1)}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {!loading && !error && orders && orders.length === 0 ? (
        <EmptyState title="No orders match" message="Try a different search term, status or source." />
      ) : null}

      {!loading && !error && pageRows.length > 0 ? (
        <div>
          <p className="mb-2 text-sm text-muted-foreground tabular-nums">
            {orders?.length} order{orders?.length === 1 ? "" : "s"}
            {hasPacked ? " · select packed orders to book a courier in bulk" : ""}
          </p>
          <DataTable
            caption="Orders"
            columns={columns}
            rows={pageRows}
            rowKey={(order) => order.id}
            rowHref={(order) => `/orders/${order.id}`}
            leading={
              hasPacked
                ? (order) =>
                    order.status === "packed" ? (
                      <input
                        type="checkbox"
                        aria-label={`Select ${order.orderNumber} for courier booking`}
                        checked={selectedIds.has(order.id)}
                        onChange={() => toggleSelected(order.id)}
                        className="h-5 w-5 accent-foreground"
                      />
                    ) : (
                      <span className="block h-5 w-5" aria-hidden="true" />
                    )
                : undefined
            }
          />
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={(next) => updateParams({ page: next > 1 ? String(next) : null })}
          />
        </div>
      ) : null}
    </div>
  );
}

function FilterGroup<V extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: V;
  options: readonly { value: V; label: string }[];
  onChange: (value: V) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] font-medium text-muted-foreground">{legend}</legend>
      <div className="flex flex-col">
        {options.map((option) => (
          <label
            key={option.value || "all"}
            className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg px-2 text-sm text-foreground transition-colors duration-150 hover:bg-foreground/[0.04]"
          >
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="h-4 w-4 accent-foreground"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
