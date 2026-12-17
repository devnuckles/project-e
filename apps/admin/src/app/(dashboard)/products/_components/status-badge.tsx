// Domain-typed (ProductStatus) — kept out of the shared dashboard ui.tsx,
// which stays generic and free of any feature's domain types.
import type { ProductStatus } from "@/lib/api-client";

const STATUS_STYLES: Record<ProductStatus, string> = {
  draft: "bg-midnight/10 text-midnight",
  published: "bg-deep-orchid/10 text-deep-orchid",
  scheduled: "bg-violet/10 text-violet",
};

const STATUS_LABEL: Record<ProductStatus, string> = {
  draft: "Draft",
  published: "Published",
  scheduled: "Scheduled",
};

export function StatusBadge({ status }: { status: ProductStatus }) {
  return (
    <span
      className={`inline-flex min-h-[28px] items-center rounded-full px-3 py-1 font-heading text-xs tracking-wide ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
