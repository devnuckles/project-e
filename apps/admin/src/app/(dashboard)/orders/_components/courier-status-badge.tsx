// Courier-reported status is free text (apps/api's CourierTrackingStatus —
// each courier has its own vocabulary, unlike OrderStatus), so this can't be
// a fixed Record lookup like OrderStatusBadge. Falls back to a neutral style
// for anything it doesn't specifically recognise.
const KNOWN_STYLES: Record<string, string> = {
  booked: "bg-violet/15 text-violet",
  queued_for_retry: "bg-deep-orchid/10 text-deep-orchid",
  in_transit: "bg-midnight/15 text-midnight",
  delivered: "bg-deep-orchid/20 text-deep-orchid",
};

const KNOWN_LABELS: Record<string, string> = {
  booked: "Booked",
  queued_for_retry: "Queued for retry",
  in_transit: "In transit",
  delivered: "Delivered",
};

export function CourierStatusBadge({ status, needsManualRetry }: { status: string; needsManualRetry?: boolean }) {
  if (needsManualRetry) {
    return (
      <span className="inline-flex min-h-[28px] items-center rounded-full bg-deep-orchid/15 px-3 py-1 font-heading text-xs tracking-wide text-deep-orchid">
        Needs manual retry
      </span>
    );
  }

  return (
    <span
      className={`inline-flex min-h-[28px] items-center rounded-full px-3 py-1 font-heading text-xs tracking-wide ${
        KNOWN_STYLES[status] ?? "bg-midnight/10 text-midnight/60"
      }`}
    >
      {KNOWN_LABELS[status] ?? status}
    </span>
  );
}
