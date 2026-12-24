"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { formatTaka } from "@queens-export/shared";
import { useAuth } from "@/lib/auth-context";
import { ApiError, cancelAdminOrder, confirmAdminOrder, getAdminOrder, type AdminOrderDetail } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { Icon } from "../../_components/icons";
import {
  Badge,
  Breadcrumb,
  DangerButton,
  ErrorBanner,
  InfoBanner,
  LinkButton,
  LoadingState,
  Panel,
  PrimaryButton,
  TextArea,
} from "../../_components/ui";
import { CourierSection } from "../_components/courier-section";
import { PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, RISK_FLAG_LABEL, SOURCE_LABEL } from "../_components/labels";
import { OrderStatusBadge } from "../_components/status-badge";

const CRUMBS = [{ label: "Orders", href: "/orders" }] as const;

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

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

  if (loading && !order) {
    return (
      <div>
        <Breadcrumb items={CRUMBS} />
        <LoadingState label="Loading order…" rows={6} />
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Breadcrumb items={CRUMBS} />
        <ErrorBanner message={loadError ?? "Something went wrong, try again."} />
        <LinkButton href="/orders" variant="secondary">
          Back to orders
        </LinkButton>
      </div>
    );
  }

  const canConfirm = order.status === "pending_confirmation";
  const canCancel = order.status === "pending_confirmation" || order.status === "confirmed";
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-6">
      <div>
        <Breadcrumb items={CRUMBS} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">{order.orderNumber}</h1>
              <OrderStatusBadge status={order.status} />
              {order.aiDraft ? <Badge tone="info">AI draft</Badge> : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Placed {new Date(order.createdAt).toLocaleString("en-GB")} via {SOURCE_LABEL[order.source]}
            </p>
          </div>
        </div>
      </div>

      {notice ? <InfoBanner message={notice} /> : null}
      {confirmError ? <ErrorBanner message={confirmError} /> : null}

      {canConfirm || canCancel || order.riskFlags.length > 0 ? (
        <section
          aria-label="Order actions"
          className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${
            order.riskFlags.length > 0 ? "border-destructive/30 bg-destructive/5" : "border-border bg-card"
          }`}
        >
          {order.riskFlags.length > 0 ? (
            <div className="flex min-w-0 items-start gap-3">
              <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Check before confirming</p>
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Risk flags">
                  {order.riskFlags.map((flag) => (
                    <li key={flag}>
                      <Badge tone="destructive">{RISK_FLAG_LABEL[flag]}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No risk flags on this order.</p>
          )}
          {canConfirm || canCancel ? (
            <div className="flex shrink-0 flex-wrap gap-3">
              {canCancel ? (
                <DangerButton type="button" onClick={openCancelDialog}>
                  Cancel order
                </DangerButton>
              ) : null}
              {canConfirm ? (
                <PrimaryButton type="button" pending={confirming} onClick={handleConfirm}>
                  Confirm order
                </PrimaryButton>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          {order.cancelledReason ? (
            <Panel title="Cancellation reason">
              <p className="text-sm text-foreground">{order.cancelledReason}</p>
            </Panel>
          ) : null}

          <Panel title="Items" description={`${itemCount} item${itemCount === 1 ? "" : "s"}`} flush>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="border-y border-border text-xs font-medium text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3">SKU</th>
                    <th scope="col" className="px-5 py-3">Size</th>
                    <th scope="col" className="px-5 py-3 text-right">Qty</th>
                    <th scope="col" className="px-5 py-3 text-right">Unit price</th>
                    <th scope="col" className="px-5 py-3 text-right">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {order.items.map((item) => (
                    <tr key={`${item.sku}-${item.size}`}>
                      <td className="px-5 py-3 font-medium text-foreground">{item.sku}</td>
                      <td className="px-5 py-3 text-foreground">{item.size}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{item.quantity}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatTaka(item.unitPricePoisha)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatTaka(item.lineTotalPoisha)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="flex flex-col gap-1.5 border-t border-border px-5 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums text-foreground">{formatTaka(order.subtotalPoisha)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Delivery charge</dt>
                <dd className="tabular-nums text-foreground">{formatTaka(order.deliveryChargePoisha)}</dd>
              </div>
              {order.couponCode ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Coupon ({order.couponCode})</dt>
                  <dd className="tabular-nums text-foreground">-{formatTaka(order.discountPoisha)}</dd>
                </div>
              ) : null}
              <div className="mt-1 flex justify-between border-t border-border pt-2.5 text-base font-semibold">
                <dt className="text-foreground">Total</dt>
                <dd className="tabular-nums text-foreground">{formatTaka(order.totalPoisha)}</dd>
              </div>
            </dl>
          </Panel>

          {accessToken ? <CourierSection orderId={order.id} orderStatus={order.status} accessToken={accessToken} /> : null}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Customer">
            <dl className="flex flex-col gap-3">
              <DetailRow label="Name">{order.customerName}</DetailRow>
              <DetailRow label="Phone">
                <a href={`tel:${order.customerPhone}`} className="tabular-nums text-foreground underline underline-offset-2 hover:text-primary">
                  {order.customerPhone}
                </a>
              </DetailRow>
              <DetailRow label="Address">
                {order.addressLine}, {order.thana}, {order.district}
              </DetailRow>
              <DetailRow label="Delivery zone">{order.deliveryZone}</DetailRow>
            </dl>
          </Panel>

          <Panel title="Payment">
            <dl className="flex flex-col gap-3">
              <DetailRow label="Method">{PAYMENT_METHOD_LABEL[order.paymentMethod]}</DetailRow>
              <DetailRow label="Status">{PAYMENT_STATUS_LABEL[order.paymentStatus]}</DetailRow>
              {order.advancePaidPoisha > 0 ? (
                <DetailRow label="Advance paid">
                  <span className="tabular-nums">{formatTaka(order.advancePaidPoisha)}</span>
                </DetailRow>
              ) : null}
            </dl>
          </Panel>

          <Panel title="Source">
            <p className="text-sm text-foreground">
              {SOURCE_LABEL[order.source]}
              {order.aiDraft ? " · AI-drafted" : ""}
            </p>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title={`Cancel order ${order.orderNumber}?`}
        description="This releases any reserved stock and cannot be undone. A reason is required."
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        destructive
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
