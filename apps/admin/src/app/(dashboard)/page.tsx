"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatTaka } from "@queens-export/shared";
import { useAuth } from "@/lib/auth-context";
import { ApiError, getAdminDashboard, type AdminDashboard } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { EmptyState, ErrorBanner, GhostButton, LoadingState, PageHeading, Panel } from "./_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; dashboard: AdminDashboard };

/**
 * specs/dashboard-reports.md #1. Replaces the old placeholder "You're
 * logged in" home page — this is the authenticated landing spot now, same
 * route (`/`), same `DashboardNav` "Dashboard" link.
 */
export default function DashboardPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    getAdminDashboard(accessToken)
      .then((dashboard) => {
        if (!cancelled) setState({ status: "ready", dashboard });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadToken]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Dashboard" subtitle="Today's orders, the confirmation queue and what needs attention." />

      {state.status === "loading" ? <LoadingState label="Loading dashboard…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-2xl border-l-4 border-violet bg-white p-6 shadow-sm">
          <p className="font-heading text-sm text-midnight">Reports access only</p>
          <p className="mt-1 text-sm text-midnight/70">
            The dashboard is limited to Owner, Manager and Order desk accounts. Ask an Owner if you need access.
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

      {state.status === "ready" ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Today's orders" value={String(state.dashboard.todayOrderCount)} />
            <StatCard label="Today's revenue" value={formatTaka(state.dashboard.todayRevenuePoisha)} />
            <StatCard
              label="Pending confirmation"
              value={String(state.dashboard.pendingConfirmationCount)}
              href="/orders?status=pending_confirmation&sort=oldest"
            />
            <StatCard
              label="Ready to dispatch"
              value={String(state.dashboard.readyToDispatchCount)}
              href="/orders?status=packed"
            />
            <StatCard
              label="COD due from couriers"
              value={formatTaka(state.dashboard.codDueFromCouriers.amountPoisha)}
              hint={`${state.dashboard.codDueFromCouriers.orderCount} order${state.dashboard.codDueFromCouriers.orderCount === 1 ? "" : "s"}`}
              href="/orders?status=dispatched"
            />
          </div>

          <Panel>
            <h2 className="font-heading text-lg text-midnight">Low stock</h2>
            <p className="mt-1 text-sm text-midnight/60">
              Variants with fewer units available than the configured low-stock threshold.
            </p>

            {state.dashboard.lowStockVariants.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="Nothing low on stock" message="Every variant is above the low-stock threshold." />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-midnight/10">
                {state.dashboard.lowStockVariants.map((variant) => (
                  <li key={variant.variantId} className="flex items-center justify-between gap-3 py-3">
                    <Link
                      href={`/products/${variant.productId}`}
                      className="min-w-0 flex-1 rounded-lg transition hover:bg-petal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
                    >
                      <p className="truncate font-heading text-sm text-midnight">
                        {variant.productTitleEn ?? variant.productTitleBn ?? variant.sku}
                      </p>
                      <p className="truncate text-xs text-midnight/50">
                        {variant.sku} · {variant.size} · {variant.colour}
                      </p>
                    </Link>
                    <span className="shrink-0 rounded-full bg-deep-orchid/10 px-3 py-1 font-heading text-xs tracking-wide text-deep-orchid">
                      {variant.available} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      ) : null}
    </div>
  );
}

function StatCard({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const content = (
    <>
      <p className="font-heading text-xs uppercase tracking-wide text-midnight/60">{label}</p>
      <p className="mt-2 font-heading text-2xl text-midnight">{value}</p>
      {hint ? <p className="mt-1 text-xs text-midnight/50">{hint}</p> : null}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
      >
        {content}
      </Link>
    );
  }

  return <div className="rounded-2xl bg-white p-5 shadow-sm">{content}</div>;
}
