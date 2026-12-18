"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ApiError, listAdminBanners, reorderAdminBanners, type Banner } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { EmptyState, ErrorBanner, GhostButton, LoadingState, PageHeading } from "../_components/ui";
import { AddBannerForm } from "./_components/add-banner-form";
import { BannerRow } from "./_components/banner-row";

/**
 * specs/merchandising.md #9: list/create/edit/reorder/schedule home-page
 * banners. Reorder uses simple move-up/move-down buttons rather than a
 * drag-and-drop library — same end result (a PATCH to
 * /admin/content/banners/order with the new id sequence) with less client
 * JS and no extra dependency, and it's fully keyboard-operable.
 */
export default function BannersPage() {
  const { accessToken } = useAuth();
  const [banners, setBanners] = useState<Banner[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    listAdminBanners(accessToken)
      .then(setBanners)
      .catch((err) => {
        setError(err instanceof ApiError ? copyForApiError(err, "banners") : "Something went wrong, try again.");
      })
      .finally(() => setLoading(false));
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleMove(bannerId: string, direction: "up" | "down") {
    if (!accessToken || !banners) return;
    const index = banners.findIndex((b) => b.id === bannerId);
    const swapWith = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || swapWith < 0 || swapWith >= banners.length) return;

    const reordered = [...banners];
    const moved = reordered.splice(index, 1)[0];
    if (!moved) return;
    reordered.splice(swapWith, 0, moved);

    setBanners(reordered);
    setReorderError(null);
    try {
      await reorderAdminBanners(
        accessToken,
        reordered.map((b) => b.id)
      );
      load();
    } catch (err) {
      setReorderError(err instanceof ApiError ? copyForApiError(err, "banners") : "Something went wrong, try again.");
      load();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Home page banners"
        subtitle="Admin-managed banners and home sections, with a schedule (specs/merchandising.md)."
      />

      {reorderError ? <ErrorBanner message={reorderError} /> : null}

      {loading ? <LoadingState label="Loading banners…" /> : null}

      {!loading && error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={error} />
          <GhostButton type="button" onClick={load}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {!loading && !error && banners && banners.length === 0 && !adding ? (
        <EmptyState title="No banners yet" message="Add the first banner for the home page." />
      ) : null}

      {!loading && !error && banners ? (
        <ul className="divide-y divide-midnight/10 rounded-lg border border-midnight/10 bg-white">
          {banners.map((banner, index) => (
            <BannerRow
              key={banner.id}
              accessToken={accessToken ?? ""}
              banner={banner}
              isFirst={index === 0}
              isLast={index === banners.length - 1}
              onChanged={load}
              onMove={(direction) => handleMove(banner.id, direction)}
            />
          ))}
          {adding ? (
            <AddBannerForm
              accessToken={accessToken ?? ""}
              nextSortOrder={banners.length}
              onAdded={() => {
                setAdding(false);
                load();
              }}
              onCancel={() => setAdding(false)}
            />
          ) : null}
        </ul>
      ) : null}

      {!loading && !error && !adding ? (
        <div>
          <GhostButton type="button" onClick={() => setAdding(true)}>
            + Add banner
          </GhostButton>
        </div>
      ) : null}
    </div>
  );
}
