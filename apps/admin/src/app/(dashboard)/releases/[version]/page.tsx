"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { ApiError, getRelease, type ReleaseDetail } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { ErrorBanner, LoadingState, Panel } from "../../_components/ui";
import { ReleaseMarkdown } from "../_components/release-markdown";

export default function ReleaseNoteDetailPage() {
  const { accessToken } = useAuth();
  const params = useParams<{ version: string }>();
  const version = params.version;

  const [release, setRelease] = useState<ReleaseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    getRelease(accessToken, version)
      .then((result) => {
        if (!cancelled) setRelease(result);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? copyForApiError(err, "releases") : "Something went wrong, try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, version]);

  const backLinkClass =
    "inline-flex min-h-[44px] items-center rounded-lg border border-midnight/20 px-4 py-2 font-heading text-sm tracking-wide text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid";

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href="/releases" className={`self-start ${backLinkClass}`}>
        ← All release notes
      </Link>

      {loading ? <LoadingState label="Loading release note…" /> : null}
      {!loading && error ? <ErrorBanner message={error} /> : null}
      {!loading && !error && release ? (
        <Panel>
          <ReleaseMarkdown markdown={release.markdown} />
        </Panel>
      ) : null}
    </div>
  );
}
