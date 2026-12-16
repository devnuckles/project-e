import type { ProductProps } from "../domain/product.entity";
import type { ProductVariantProps } from "../domain/product-variant.entity";
import type { ProductImageProps } from "../domain/product-image.entity";

export type VariantStockStatus = "in_stock" | "sold_out" | "unknown";

export interface VariantWithStock extends ProductVariantProps {
  readonly stockStatus: VariantStockStatus;
}

export interface ProductWithVariantsAndImages {
  readonly product: ProductProps;
  readonly variants: readonly VariantWithStock[];
  readonly images: readonly ProductImageProps[];
}

/** specs/catalog.md #10, #11: null ("unknown") never reads as "sold out" — fail open until Inventory is real. */
export function toStockStatus(available: number | null): VariantStockStatus {
  if (available === null) {
    return "unknown";
  }
  return available > 0 ? "in_stock" : "sold_out";
}
