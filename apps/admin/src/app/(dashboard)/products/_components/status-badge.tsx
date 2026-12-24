import type { ProductStatus } from "@/lib/api-client";
import { Badge, type BadgeTone } from "../../_components/ui";

const STATUS: Record<ProductStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  published: { label: "Published", tone: "success" },
  scheduled: { label: "Scheduled", tone: "info" },
};

export function StatusBadge({ status }: { status: ProductStatus }) {
  return <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
}
