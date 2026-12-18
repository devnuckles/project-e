"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  bookCourier,
  downloadCourierDocument,
  getCourierBooking,
  refreshCourierStatus,
  retryCourierBooking,
  COURIERS,
  type Courier,
  type CourierBooking,
  type OrderStatus,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { ErrorBanner, GhostButton, LoadingState, PrimaryButton, SelectField } from "../../_components/ui";
import { CourierStatusBadge } from "./courier-status-badge";

const COURIER_LABEL: Record<Courier, string> = {
  pathao: "Pathao",
  steadfast: "Steadfast",
};

// specs/courier-booking.md #1: booking only applies once an order is
// packed or further along (it stays visible after dispatch so staff can
// still refresh status / download documents for an already-booked order).
const COURIER_VISIBLE_STATUSES: readonly OrderStatus[] = ["packed", "dispatched", "delivered", "refused", "exchange"];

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

export function CourierSection({
  orderId,
  orderStatus,
  accessToken,
}: {
  orderId: string;
  orderStatus: OrderStatus;
  accessToken: string;
}) {
  const [booking, setBooking] = useState<CourierBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [courierOverride, setCourierOverride] = useState<"" | Courier>("");
  const [bookingInProgress, setBookingInProgress] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const [downloadingKind, setDownloadingKind] = useState<"label" | "invoice" | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    getCourierBooking(accessToken, orderId)
      .then(setBooking)
      .catch((error) => {
        setLoadError(error instanceof ApiError ? copyForApiError(error, "courier") : "Something went wrong, try again.");
      })
      .finally(() => setLoading(false));
  }, [accessToken, orderId]);

  const visible = COURIER_VISIBLE_STATUSES.includes(orderStatus);

  useEffect(() => {
    // Not yet packed → nothing to book or show; skip the fetch entirely.
    if (visible) load();
  }, [visible, load]);

  if (!visible) {
    return null;
  }

  async function handleBook() {
    setBookError(null);
    setBookingInProgress(true);
    try {
      const result = await bookCourier(accessToken, orderId, courierOverride || undefined);
      setBooking(result);
    } catch (error) {
      setBookError(error instanceof ApiError ? copyForApiError(error, "courier") : "Something went wrong, try again.");
    } finally {
      setBookingInProgress(false);
    }
  }

  async function handleRefresh() {
    setRefreshError(null);
    setRefreshing(true);
    try {
      const result = await refreshCourierStatus(accessToken, orderId);
      setBooking(result);
    } catch (error) {
      setRefreshError(error instanceof ApiError ? copyForApiError(error, "courier") : "Something went wrong, try again.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRetry() {
    setRetryError(null);
    setRetrying(true);
    try {
      const result = await retryCourierBooking(accessToken, orderId);
      setBooking(result);
    } catch (error) {
      setRetryError(error instanceof ApiError ? copyForApiError(error, "courier") : "Something went wrong, try again.");
    } finally {
      setRetrying(false);
    }
  }

  async function handleDownload(kind: "label" | "invoice") {
    setDownloadError(null);
    setDownloadingKind(kind);
    try {
      const blob = await downloadCourierDocument(accessToken, orderId, kind);
      triggerBrowserDownload(blob, `courier-${kind}-${orderId}.pdf`);
    } catch (error) {
      setDownloadError(error instanceof ApiError ? copyForApiError(error, "courier") : "Something went wrong, try again.");
    } finally {
      setDownloadingKind(null);
    }
  }

  return (
    <section className="mb-8">
      <h2 className="mb-4 font-heading text-lg text-midnight">Courier</h2>

      {loading ? <LoadingState label="Loading courier booking…" /> : null}
      {!loading && loadError ? <ErrorBanner message={loadError} /> : null}

      {!loading && !loadError && booking ? (
        <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-heading text-sm text-midnight">{COURIER_LABEL[booking.courier]}</span>
            <CourierStatusBadge status={booking.status} needsManualRetry={booking.needsManualRetry} />
          </div>
          <dl className="flex flex-col gap-1 text-sm">
            {booking.consignmentId ? (
              <div className="flex justify-between gap-4">
                <dt className="text-midnight/60">Consignment</dt>
                <dd className="text-midnight">{booking.consignmentId}</dd>
              </div>
            ) : null}
            {booking.trackingCode ? (
              <div className="flex justify-between gap-4">
                <dt className="text-midnight/60">Tracking code</dt>
                <dd className="text-midnight">{booking.trackingCode}</dd>
              </div>
            ) : null}
            {booking.lastError ? (
              <div className="flex justify-between gap-4">
                <dt className="text-midnight/60">Last error</dt>
                <dd className="text-deep-orchid">{booking.lastError}</dd>
              </div>
            ) : null}
            {booking.statusCheckedAt ? (
              <div className="flex justify-between gap-4">
                <dt className="text-midnight/60">Last checked</dt>
                <dd className="text-midnight">{new Date(booking.statusCheckedAt).toLocaleString()}</dd>
              </div>
            ) : null}
          </dl>

          {refreshError ? <ErrorBanner message={refreshError} /> : null}
          {retryError ? <ErrorBanner message={retryError} /> : null}
          {downloadError ? <ErrorBanner message={downloadError} /> : null}

          <div className="flex flex-wrap gap-3">
            {booking.consignmentId ? (
              <>
                <GhostButton type="button" onClick={handleRefresh} disabled={refreshing}>
                  {refreshing ? "Refreshing…" : "Refresh status"}
                </GhostButton>
                <GhostButton type="button" onClick={() => handleDownload("label")} disabled={downloadingKind !== null}>
                  {downloadingKind === "label" ? "Preparing…" : "Download label"}
                </GhostButton>
                <GhostButton type="button" onClick={() => handleDownload("invoice")} disabled={downloadingKind !== null}>
                  {downloadingKind === "invoice" ? "Preparing…" : "Download invoice"}
                </GhostButton>
              </>
            ) : (
              // No consignment yet (queued_for_retry / needs_manual_retry) — "Refresh status" has
              // nothing to call the gateway with; retry the booking in place instead.
              <PrimaryButton type="button" pending={retrying} onClick={handleRetry}>
                Retry booking
              </PrimaryButton>
            )}
          </div>
        </div>
      ) : null}

      {!loading && !loadError && !booking ? (
        <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm">
          <div className="max-w-[220px]">
            <SelectField
              label="Courier"
              value={courierOverride}
              onChange={(event) => setCourierOverride(event.target.value as "" | Courier)}
              disabled={bookingInProgress}
            >
              <option value="">Use district default</option>
              {COURIERS.map((courier) => (
                <option key={courier} value={courier}>
                  {COURIER_LABEL[courier]}
                </option>
              ))}
            </SelectField>
          </div>
          {bookError ? <ErrorBanner message={bookError} /> : null}
          <div>
            <PrimaryButton type="button" pending={bookingInProgress} onClick={handleBook}>
              Book courier
            </PrimaryButton>
          </div>
        </div>
      ) : null}
    </section>
  );
}
