"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import { formatTaka } from "@queens-export/shared";
import { fetchOrderForTracking, type OrderResponse, type OrderStatus } from "@/lib/orders-api";
import { friendlyErrorMessage } from "@/lib/error-messages";
import { phoneSchema } from "@/lib/validation/auth";
import { orderNumberSchema } from "@/lib/validation/order-tracking";

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_confirmation: "Pending confirmation",
  confirmed: "Confirmed",
  packed: "Packed",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refused: "Refused at delivery",
  exchange: "Exchange in progress",
};

/**
 * No numeric ETA exists anywhere in this contract (ordering-read-models.ts's
 * own docblock: "delivery estimate ... frontend-rendered static/templated
 * content, not something this response fabricates") — so rather than invent
 * a day count, this narrates the real order-status enum into plain language.
 */
function statusNote(status: OrderStatus): string {
  switch (status) {
    case "pending_confirmation":
      return "We'll confirm this on WhatsApp or by phone before it's packed.";
    case "confirmed":
      return "Confirmed — your order is being prepared for dispatch.";
    case "packed":
      return "Packed and waiting for courier pickup.";
    case "dispatched":
      return "On its way with the courier. Your courier will share the exact delivery time.";
    case "delivered":
      return "Delivered. Thank you for shopping with us.";
    case "cancelled":
      return "This order was cancelled; any reserved stock has been released.";
    case "refused":
      return "This parcel was refused at delivery and returned to us.";
    case "exchange":
      return "An exchange is being processed for this order.";
    default:
      return "";
  }
}

const PAYMENT_METHOD_LABELS: Record<OrderResponse["paymentMethod"], string> = {
  cod: "Cash on delivery",
  online: "Paid online",
  advance_cod: "Advance paid online, remainder COD",
};

const PAYMENT_STATUS_LABELS: Record<OrderResponse["paymentStatus"], string> = {
  unpaid: "Unpaid (due on delivery)",
  advance_paid: "Advance paid",
  paid: "Paid",
  failed: "Payment failed",
};

type Status = "idle" | "loading" | "error" | "success";

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [orderNumberError, setOrderNumberError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderResponse | null>(null);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const orderNumberResult = orderNumberSchema.safeParse(orderNumber);
      const phoneResult = phoneSchema.safeParse(phone);
      setOrderNumberError(orderNumberResult.success ? null : (orderNumberResult.error.issues[0]?.message ?? "Enter your order number."));
      setPhoneError(phoneResult.success ? null : (phoneResult.error.issues[0]?.message ?? "Enter a valid phone number."));
      if (!orderNumberResult.success || !phoneResult.success) return;

      setFormError(null);
      setStatus("loading");
      setOrder(null);

      (async () => {
        try {
          const found = await fetchOrderForTracking(orderNumberResult.data, phoneResult.data);
          setOrder(found);
          setStatus("success");
        } catch (error) {
          setFormError(friendlyErrorMessage(error));
          setStatus("error");
        }
      })();
    },
    [orderNumber, phone]
  );

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-8 px-4 py-12">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="font-heading text-2xl text-midnight">Track your order</h1>
        <p className="text-sm text-midnight/70">
          Enter your order number and the phone number you used to place it.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="orderNumber" className="text-sm font-medium text-midnight">
            Order number
          </label>
          <input
            id="orderNumber"
            name="orderNumber"
            type="text"
            autoComplete="off"
            placeholder="QE-2026-000123"
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
            disabled={status === "loading"}
            aria-invalid={orderNumberError ? true : undefined}
            aria-describedby={orderNumberError ? "order-number-error" : undefined}
            className="min-h-[44px] rounded-md border border-midnight/20 bg-white px-3 text-base text-midnight placeholder:text-midnight/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:opacity-60"
          />
          {orderNumberError ? (
            <p id="order-number-error" className="text-sm text-deep-orchid">
              {orderNumberError}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="phone" className="text-sm font-medium text-midnight">
            Phone number
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="01712345678"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            disabled={status === "loading"}
            aria-invalid={phoneError ? true : undefined}
            aria-describedby={phoneError ? "phone-error" : undefined}
            className="min-h-[44px] rounded-md border border-midnight/20 bg-white px-3 text-base text-midnight placeholder:text-midnight/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:opacity-60"
          />
          {phoneError ? (
            <p id="phone-error" className="text-sm text-deep-orchid">
              {phoneError}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={status === "loading"}
          className="min-h-[44px] rounded-md bg-deep-orchid px-4 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === "loading" ? "Checking…" : "Track order"}
        </button>
      </form>

      {formError ? (
        <p
          role="alert"
          aria-live="assertive"
          className="rounded-md border border-deep-orchid/30 bg-petal px-4 py-3 text-sm text-midnight"
        >
          {formError}
        </p>
      ) : null}

      {status === "success" && order ? <OrderSummary order={order} /> : null}
    </main>
  );
}

function OrderSummary({ order }: { order: OrderResponse }) {
  return (
    <section aria-label="Order status" className="flex flex-col gap-6 rounded-md border border-midnight/10 p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs text-midnight/50">Order</p>
          <p className="font-heading text-lg text-midnight">{order.orderNumber}</p>
        </div>
        <span className="rounded-full bg-petal px-3 py-1 text-xs font-semibold text-midnight">
          {STATUS_LABELS[order.status]}
        </span>
      </div>

      <p className="text-sm text-midnight/80">{statusNote(order.status)}</p>

      <ul className="flex flex-col divide-y divide-midnight/10 border-y border-midnight/10">
        {order.items.map((item, index) => (
          <li key={`${item.sku}-${index}`} className="flex items-center justify-between gap-2 py-3 text-sm">
            <div>
              <p className="font-medium text-midnight">{item.sku}</p>
              <p className="text-xs text-midnight/60">
                Size {item.size} &middot; Qty {item.quantity}
              </p>
            </div>
            <span className="text-midnight">{formatTaka(item.lineTotalPoisha)}</span>
          </li>
        ))}
      </ul>

      <dl className="flex flex-col gap-1.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-midnight/60">Subtotal</dt>
          <dd className="text-midnight">{formatTaka(order.subtotalPoisha)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-midnight/60">Delivery charge</dt>
          <dd className="text-midnight">{formatTaka(order.deliveryChargePoisha)}</dd>
        </div>
        <div className="flex justify-between text-base font-semibold">
          <dt className="text-midnight">Total</dt>
          <dd className="text-midnight">{formatTaka(order.totalPoisha)}</dd>
        </div>
        <div className="flex justify-between pt-2 text-xs text-midnight/60">
          <dt>Payment</dt>
          <dd>
            {PAYMENT_METHOD_LABELS[order.paymentMethod]} &middot; {PAYMENT_STATUS_LABELS[order.paymentStatus]}
          </dd>
        </div>
        <div className="flex justify-between text-xs text-midnight/60">
          <dt>Delivering to</dt>
          <dd>
            {order.thana}, {order.district}
          </dd>
        </div>
      </dl>

      <p className="text-xs text-midnight/50">
        Questions about an exchange or return? See our{" "}
        <Link href="/returns" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
          returns &amp; exchange policy
        </Link>
        .
      </p>
    </section>
  );
}
