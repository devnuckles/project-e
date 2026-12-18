"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { formatTaka } from "@queens-export/shared";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  cancelAdminOrder,
  confirmAdminOrder,
  getAdminOrder,
  type AdminOrderDetail,
  type RiskFlag,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { DangerButton, ErrorBanner, InfoBanner, LoadingState, PageHeading, PrimaryButton, TextArea } from "../../_components/ui";
import { CourierSection } from "../_components/courier-section";
import { OrderStatusBadge } from "../_components/status-badge";

const SOURCE_LABEL: Record<AdminOrderDetail["source"], string> = {
  website: "Website",
  messenger: "Messenger",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  ai_agent: "AI agent",
  staff: "Staff",
};

const PAYMENT_METHOD_LABEL: Record<AdminOrderDetail["paymentMethod"], string> = {
  cod: "Cash on delivery",
  online: "Online payment",
  advance_cod: "Advance + cash on delivery",
};

const PAYMENT_STATUS_LABEL: Record<AdminOrderDetail["paymentStatus"], string> = {
  unpaid: "Unpaid",
  advance_paid: "Advance paid",
  paid: "Paid",
  failed: "Failed",
};

const RISK_FLAG_LABEL: Record<RiskFlag, string> = {
  duplicate_order: "Duplicate order",
  blocklisted_phone: "Blocklisted phone",
  incomplete_address: "Incomplete address",
  first_time_high_value_order_outside_dhaka: "First-time high-value order outside Dhaka",
};

const backLinkClass =
  "inline-flex min-h-[44px] items-center rounded-lg border border-midnight/20 px-4 py-2 font-heading text-sm tracking-wide text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid";

export default function OrderDetailPage() {
  const { accessToken } = useAuth();
  const params = useParams<{ id: string }>();
  const orderId = params.id;

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!accessToken) return;
    setLoading(true);
    setLoadError(null);
    getAdminOrder(accessToken, orderId)
      .then(setOrder)
      .catch((error) => {
        setLoadError(error instanceof ApiError ? copyForApiError(error, "orders") : "Something went wrong, try again.");
      })
      .finally(() => setLoading(false));
  }, [accessToken, orderId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleConfirm() {
    if (!accessToken) return;
    setConfirmError(null);
    setNotice(null);
    setConfirming(true);
    try {
      const result = await confirmAdminOrder(accessToken, orderId);
      if (!result.confirmed) {
        setNotice("This order was already handled — it's no longer pending confirmation.");
      }
      load();
    } catch (error) {
      setConfirmError(error instanceof ApiError ? copyForApiError(error, "orders") : "Something went wrong, try again.");
    } finally {
      setConfirming(false);
    }
  }

  function openCancelDialog() {
    setCancelReason("");
    setCancelError(null);
    setCancelOpen(true);
  }

  async function handleCancelConfirm() {
    if (!accessToken) return;
    const reason = cancelReason.trim();
    if (!reason) {
      setCancelError("Enter a reason before cancelling.");
      return;
    }
    setCancelError(null);
    setCancelling(true);
    try {
      const result = await cancelAdminOrder(accessToken, orderId, reason);
      setCancelOpen(false);
      setNotice(result.cancelled ? null : "This order was already handled — it couldn't be cancelled.");
      load();
    } catch (error) {
      setCancelError(error instanceof ApiError ? copyForApiError(error, "orders") : "Something went wrong, try again.");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl">
        <LoadingState label="Loading order…" />
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="mx-auto max-w-2xl">
        <ErrorBanner message={loadError ?? "Something went wrong, try again."} />
        <div className="mt-4">
          <Link href="/orders" className={backLinkClass}>
            Back to orders
          </Link>
        </div>
      </div>
    );
  }

  const canConfirm = order.status === "pending_confirmation";
  const canCancel = order.status === "pending_confirmation" || order.status === "confirmed";

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <PageHeading title={order.orderNumber} />
          <OrderStatusBadge status={order.status} />
          {order.aiDraft ? (
            <span className="inline-flex min-h-[28px] items-center rounded-full bg-violet/15 px-3 py-1 font-heading text-xs tracking-wide text-violet">
              AI draft
            </span>
          ) : null}
        </div>
        <Link href="/orders" className={backLinkClass}>
          Back to orders
        </Link>
      </div>

      {notice ? (
        <div className="mb-4">
          <InfoBanner message={notice} />
        </div>
      ) : null}
      {confirmError ? (
        <div className="mb-4">
          <ErrorBanner message={confirmError} />
        </div>
      ) : null}

      {canConfirm || canCancel ? (
        <div className="mb-8 flex flex-wrap gap-3">
          {canConfirm ? (
            <PrimaryButton type="button" pending={confirming} onClick={handleConfirm}>
              Confirm order
            </PrimaryButton>
          ) : null}
          {canCancel ? (
            <DangerButton type="button" onClick={openCancelDialog}>
              Cancel order
            </DangerButton>
          ) : null}
        </div>
      ) : null}

      {order.cancelledReason ? (
        <section className="mb-8">
          <h2 className="mb-2 font-heading text-lg text-midnight">Cancellation reason</h2>
          <p className="rounded-lg bg-petal px-4 py-3 text-sm text-midnight">{order.cancelledReason}</p>
        </section>
      ) : null}

      <section className="mb-8">
        <h2 className="mb-4 font-heading text-lg text-midnight">Items</h2>
        <div className="overflow-x-auto rounded-lg border border-midnight/10">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-petal text-xs uppercase tracking-wide text-midnight/60">
              <tr>
                <th className="px-4 py-3 font-heading">SKU</th>
                <th className="px-4 py-3 font-heading">Size</th>
                <th className="px-4 py-3 font-heading">Qty</th>
                <th className="px-4 py-3 font-heading">Unit price</th>
                <th className="px-4 py-3 font-heading">Line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-midnight/10">
              {order.items.map((item) => (
                <tr key={`${item.sku}-${item.size}`}>
                  <td className="px-4 py-3">{item.sku}</td>
                  <td className="px-4 py-3">{item.size}</td>
                  <td className="px-4 py-3">{item.quantity}</td>
                  <td className="px-4 py-3">{formatTaka(item.unitPricePoisha)}</td>
                  <td className="px-4 py-3">{formatTaka(item.lineTotalPoisha)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="mt-4 flex flex-col gap-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-midnight/60">Subtotal</dt>
            <dd className="text-midnight">{formatTaka(order.subtotalPoisha)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-midnight/60">Delivery charge</dt>
            <dd className="text-midnight">{formatTaka(order.deliveryChargePoisha)}</dd>
          </div>
          {order.couponCode ? (
            <div className="flex justify-between">
              <dt className="text-midnight/60">Coupon ({order.couponCode})</dt>
              <dd className="text-midnight">-{formatTaka(order.discountPoisha)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between font-heading text-base">
            <dt className="text-midnight">Total</dt>
            <dd className="text-midnight">{formatTaka(order.totalPoisha)}</dd>
          </div>
        </dl>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 font-heading text-lg text-midnight">Customer</h2>
        <dl className="flex flex-col gap-2 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wide text-midnight/50">Name</dt>
            <dd className="text-midnight">{order.customerName}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-midnight/50">Phone</dt>
            <dd>
              <a href={`tel:${order.customerPhone}`} className="text-deep-orchid underline-offset-2 hover:underline">
                {order.customerPhone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-midnight/50">Address</dt>
            <dd className="text-midnight">
              {order.addressLine}, {order.thana}, {order.district} ({order.deliveryZone})
            </dd>
          </div>
        </dl>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 font-heading text-lg text-midnight">Payment</h2>
        <dl className="flex flex-col gap-2 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wide text-midnight/50">Method</dt>
            <dd className="text-midnight">{PAYMENT_METHOD_LABEL[order.paymentMethod]}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-midnight/50">Status</dt>
            <dd className="text-midnight">{PAYMENT_STATUS_LABEL[order.paymentStatus]}</dd>
          </div>
          {order.advancePaidPoisha > 0 ? (
            <div>
              <dt className="text-xs uppercase tracking-wide text-midnight/50">Advance paid</dt>
              <dd className="text-midnight">{formatTaka(order.advancePaidPoisha)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      {order.riskFlags.length > 0 ? (
        <section className="mb-8">
          <h2 className="mb-4 font-heading text-lg text-midnight">Risk flags</h2>
          <div className="flex flex-wrap gap-2">
            {order.riskFlags.map((flag) => (
              <span
                key={flag}
                className="inline-flex min-h-[28px] items-center rounded-full bg-deep-orchid/10 px-3 py-1 text-xs font-heading tracking-wide text-deep-orchid"
              >
                {RISK_FLAG_LABEL[flag]}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mb-8">
        <h2 className="mb-4 font-heading text-lg text-midnight">Source</h2>
        <p className="text-sm text-midnight">
          {SOURCE_LABEL[order.source]}
          {order.aiDraft ? " · AI-drafted" : ""}
        </p>
      </section>

      {accessToken ? <CourierSection orderId={order.id} orderStatus={order.status} accessToken={accessToken} /> : null}

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel this order?"
        description="This releases any reserved stock and cannot be undone. A reason is required."
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        pending={cancelling}
        error={cancelError}
        confirmDisabled={!cancelReason.trim()}
        onConfirm={handleCancelConfirm}
        onClose={() => setCancelOpen(false)}
      >
        <TextArea
          label="Reason"
          value={cancelReason}
          onChange={(event) => setCancelReason(event.target.value)}
          placeholder="Why is this order being cancelled?"
          disabled={cancelling}
        />
      </ConfirmDialog>
    </div>
  );
}
