import type { OrderStatus } from "@/lib/api-client";
import { Badge, type BadgeTone } from "../../_components/ui";

const STATUS: Record<OrderStatus, { label: string; tone: BadgeTone }> = {
  pending_confirmation: { label: "Pending confirmation", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "info" },
  packed: { label: "Packed", tone: "info" },
  dispatched: { label: "Dispatched", tone: "info" },
  delivered: { label: "Delivered", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  refused: { label: "Refused", tone: "destructive" },
  exchange: { label: "Exchange", tone: "warning" },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
}
