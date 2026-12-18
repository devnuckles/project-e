// Domain-typed (OrderStatus) — kept out of the shared dashboard ui.tsx, which
// stays generic and free of any feature's domain types. Same pattern as
// products/_components/status-badge.tsx's ProductStatus badge.
import type { OrderStatus } from "@/lib/api-client";

const STATUS_STYLES: Record<OrderStatus, string> = {
  pending_confirmation: "bg-violet/15 text-violet",
  confirmed: "bg-deep-orchid/10 text-deep-orchid",
  packed: "bg-midnight/10 text-midnight",
  dispatched: "bg-midnight/15 text-midnight",
  delivered: "bg-deep-orchid/20 text-deep-orchid",
  cancelled: "bg-midnight/10 text-midnight/60",
  refused: "bg-midnight/10 text-midnight/60",
  exchange: "bg-violet/10 text-violet",
};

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

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex min-h-[28px] items-center rounded-full px-3 py-1 font-heading text-xs tracking-wide ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
