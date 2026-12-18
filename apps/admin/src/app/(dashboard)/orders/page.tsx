"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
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
import { EmptyState, ErrorBanner, GhostButton, InfoBanner, LoadingState, PrimaryButton } from "../_components/ui";
import { OrderStatusBadge } from "./_components/status-badge";

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_confirmation: "Pending confirmation",
  confirmed: "Confirmed",
  packed: "Packed",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refused: "Refused",
  exchange: "Exchange",
};

const SOURCE_LABEL: Record<OrderSource, string> = {
  website: "Website",
  messenger: "Messenger",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  ai_agent: "AI agent",
  staff: "Staff",
};

export default function OrdersListPage() {
  const { accessToken } = useAuth();
  // Read-once initial filter from the URL (e.g. the dashboard's "12 pending
  // confirmation" stat links to `/orders?status=pending_confirmation`) — a
  // plain useState initializer, not a synced-both-ways URL state, since
  // nothing else on this page needs to read the query string back out.
  const searchParams = useSearchParams();
  const initialStatusParam = searchParams.get("status");
  const initialStatus: "" | OrderStatus =
    initialStatusParam && (ORDER_STATUSES as readonly string[]).includes(initialStatusParam)
      ? (initialStatusParam as OrderStatus)
      : "";
  const initialSortParam = searchParams.get("sort");
  const initialSort: "newest" | "oldest" = initialSortParam === "oldest" ? "oldest" : "newest";

  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"" | OrderStatus>(initialStatus);
  const [sourceFilter, setSourceFilter] = useState<"" | OrderSource>("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">(initialSort);
  const [reloadToken, setReloadToken] = useState(0);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBooking, setBulkBooking] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkResults, setBulkResults] = useState<BulkBookCourierResult[] | null>(null);

  const queueViewActive = statusFilter === "pending_confirmation" && sort === "oldest";

  function toggleSelected(orderId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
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

  function toggleQueueView() {
    if (queueViewActive) {
      setStatusFilter("");
      setSort("newest");
    } else {
      setStatusFilter("pending_confirmation");
      setSort("oldest");
    }
  }

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    listAdminOrders(accessToken, {
      status: statusFilter || undefined,
      source: sourceFilter || undefined,
      search: search.trim() || undefined,
      sort,
    })
      .then((result) => {
        if (cancelled) return;
        setOrders(result);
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
  }, [accessToken, statusFilter, sourceFilter, search, sort, reloadToken]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl text-midnight">Orders</h1>
        <p className="mt-1 text-sm text-midnight/70">
          List, filter, search and action every order — confirm or cancel from the detail screen.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by order number, phone or name…"
          aria-label="Search orders"
          className="min-h-[44px] flex-1 rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40 sm:flex-none sm:min-w-[260px]"
        />
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as "" | OrderStatus)}
          aria-label="Filter by status"
          className="min-h-[44px] rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40"
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABEL[status]}
            </option>
          ))}
        </select>
        <select
          value={sourceFilter}
          onChange={(event) => setSourceFilter(event.target.value as "" | OrderSource)}
          aria-label="Filter by source"
          className="min-h-[44px] rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40"
        >
          <option value="">All sources</option>
          {ORDER_SOURCES.map((source) => (
            <option key={source} value={source}>
              {SOURCE_LABEL[source]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={toggleQueueView}
          aria-pressed={queueViewActive}
          className={`min-h-[44px] rounded-lg border px-4 py-2 font-heading text-sm tracking-wide transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
            queueViewActive
              ? "border-deep-orchid bg-deep-orchid/10 text-deep-orchid"
              : "border-midnight/15 text-midnight hover:border-deep-orchid/50"
          }`}
        >
          Queue view
        </button>
      </div>

      {loading ? <LoadingState label="Loading orders…" /> : null}

      {!loading && error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={error} />
          <GhostButton type="button" onClick={() => setReloadToken((t) => t + 1)}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {!loading && !error && orders && orders.length === 0 ? (
        <EmptyState
          title="No orders match"
          message="Try a different search term, status or source."
        />
      ) : null}

      {bulkResults ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-heading text-sm text-midnight">
            Booked {bulkResults.filter((r) => r.success).length} of {bulkResults.length} orders.
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            {bulkResults.map((result) => (
              <li key={result.orderId} className={result.success ? "text-midnight" : "text-deep-orchid"}>
                {result.success
                  ? `${result.orderId}: booked (${result.consignmentId ?? "consignment pending"})`
                  : `${result.orderId}: ${result.error}`}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <InfoBanner message={`${selectedIds.size} order${selectedIds.size === 1 ? "" : "s"} selected.`} />
          {bulkError ? <ErrorBanner message={bulkError} /> : null}
          <PrimaryButton type="button" pending={bulkBooking} onClick={handleBulkBookCourier}>
            Book courier
          </PrimaryButton>
          <GhostButton type="button" onClick={() => setSelectedIds(new Set())} disabled={bulkBooking}>
            Clear selection
          </GhostButton>
        </div>
      ) : null}

      {!loading && !error && orders && orders.length > 0 ? (
        <ul className="divide-y divide-midnight/10 rounded-lg border border-midnight/10 bg-white">
          {orders.map((order) => (
            <li key={order.id} className="flex items-center gap-1 pl-3">
              {order.status === "packed" ? (
                <input
                  type="checkbox"
                  aria-label={`Select ${order.orderNumber} for bulk courier booking`}
                  checked={selectedIds.has(order.id)}
                  onChange={() => toggleSelected(order.id)}
                  className="h-5 w-5 shrink-0 accent-deep-orchid"
                />
              ) : (
                <span className="inline-block h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <Link
                href={`/orders/${order.id}`}
                className="flex min-h-[64px] flex-1 flex-col gap-2 px-3 py-4 transition hover:bg-petal focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-deep-orchid sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-heading text-base text-midnight">{order.orderNumber}</p>
                    {order.aiDraft ? (
                      <span className="inline-flex min-h-[20px] items-center rounded-full bg-violet/15 px-2 py-0.5 text-[11px] font-heading tracking-wide text-violet">
                        AI draft
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-midnight/50">
                    {order.customerName} · {SOURCE_LABEL[order.source]} ·{" "}
                    {new Date(order.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-heading text-sm text-midnight">{formatTaka(order.totalPoisha)}</span>
                  <OrderStatusBadge status={order.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
