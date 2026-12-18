"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, listFeatureFlags, setFeatureFlag, type FeatureFlag } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { useAuth } from "@/lib/auth-context";
import { EmptyState, ErrorBanner, GhostButton, LoadingState, PageHeading, StatusPill } from "../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; flags: FeatureFlag[] };

export default function FeatureFlagsPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    // GET itself is the Owner-only access gate — a 403 means "not an Owner"
    // (same pattern as staff/_components/owner-gate.tsx).
    listFeatureFlags(accessToken)
      .then((flags) => {
        if (!cancelled) setState({ status: "ready", flags });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForApiError(error, "featureFlags") : "Something went wrong, try again.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  async function handleToggle(flag: FeatureFlag) {
    if (!accessToken || state.status !== "ready") return;
    setTogglingKey(flag.key);
    setToggleError(null);
    try {
      await setFeatureFlag(accessToken, flag.key, !flag.enabled);
      setState({
        status: "ready",
        flags: state.flags.map((f) => (f.key === flag.key ? { ...f, enabled: !f.enabled } : f)),
      });
    } catch (error) {
      setToggleError(error instanceof ApiError ? copyForApiError(error, "featureFlags") : "Something went wrong, try again.");
    } finally {
      setTogglingKey(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Feature flags"
        subtitle="Owner-only switches for features that need to be turned on or off without a redeploy."
      />

      {state.status === "loading" ? <LoadingState label="Loading feature flags…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-2xl border-l-4 border-violet bg-white p-6 shadow-sm">
          <p className="font-heading text-sm text-midnight">Owner access only</p>
          <p className="mt-1 text-sm text-midnight/70">
            Feature flags are limited to Owner-role accounts. Ask an Owner if you need access.
          </p>
        </div>
      ) : null}

      {state.status === "error" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={state.message} />
          <GhostButton type="button" onClick={reload}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {state.status === "ready" && toggleError ? <ErrorBanner message={toggleError} /> : null}

      {state.status === "ready" && state.flags.length === 0 ? (
        <EmptyState
          title="No feature flags yet"
          message="Flags appear here once a feature registers one in code (e.g. a courier choice)."
        />
      ) : null}

      {state.status === "ready" && state.flags.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {state.flags.map((flag) => (
            <li
              key={flag.key}
              className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-heading text-base text-midnight">{flag.label}</p>
                <p className="mt-1 text-sm text-midnight/60">{flag.description}</p>
                <p className="mt-1 text-xs text-midnight/40">
                  {flag.updatedAt ? `Last changed ${new Date(flag.updatedAt).toLocaleString()}` : "Never changed — using the default."}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusPill on={flag.enabled} onLabel="On" offLabel="Off" />
                <GhostButton type="button" onClick={() => handleToggle(flag)} disabled={togglingKey === flag.key}>
                  {togglingKey === flag.key ? "Saving…" : flag.enabled ? "Turn off" : "Turn on"}
                </GhostButton>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
