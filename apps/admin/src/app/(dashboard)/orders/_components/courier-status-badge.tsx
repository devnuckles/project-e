// Courier-reported status is free text (each courier has its own vocabulary),
// so unknown values fall back to a neutral badge showing the raw status.
import { Badge, type BadgeTone } from "../../_components/ui";

const KNOWN: Record<string, { label: string; tone: BadgeTone }> = {
  booked: { label: "Booked", tone: "info" },
  queued_for_retry: { label: "Queued for retry", tone: "warning" },
  in_transit: { label: "In transit", tone: "info" },
  delivered: { label: "Delivered", tone: "success" },
};

export function CourierStatusBadge({ status, needsManualRetry }: { status: string; needsManualRetry?: boolean }) {
  if (needsManualRetry) return <Badge tone="destructive">Needs manual retry</Badge>;
  const known = KNOWN[status];
  return <Badge tone={known?.tone ?? "neutral"}>{known?.label ?? status}</Badge>;
}
