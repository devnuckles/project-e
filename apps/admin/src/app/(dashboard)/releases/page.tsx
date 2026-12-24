"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ApiError, listReleases, type ReleaseSummary } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { EmptyState, ErrorBanner, GhostButton, LoadingState, PageHeading } from "../_components/ui";

export default function ReleaseNotesListPage() {
  const { accessToken } = useAuth();
  const [releases, setReleases] = useState<ReleaseSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    listReleases(accessToken)
      .then((result) => {
        if (!cancelled) setReleases(result);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? copyForApiError(err, "releases") : "Something went wrong, try again.");
        setReleases(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadToken]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Release notes" subtitle="What shipped in each release, in plain English." />

      {loading ? <LoadingState label="Loading release notes…" /> : null}

      {!loading && error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={error} />
          <GhostButton type="button" onClick={() => setReloadToken((t) => t + 1)}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {!loading && !error && releases && releases.length === 0 ? (
        <EmptyState title="No release notes yet" message="Release notes appear here once the first version ships." />
      ) : null}

      {!loading && !error && releases && releases.length > 0 ? (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {releases.map((release) => (
            <li key={release.version}>
              <Link
                href={`/releases/${release.version}`}
                className="flex min-h-[64px] flex-col gap-1 px-4 py-4 transition hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-heading text-base font-semibold text-foreground">v{release.version}</p>
                  {release.stage ? <p className="text-xs text-muted-foreground">{release.stage}</p> : null}
                </div>
                <span className="text-sm text-muted-foreground">{release.date ?? "—"}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
