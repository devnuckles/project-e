export interface VariantIdentity {
  readonly sku: string;
  readonly size: string;
}

/**
 * Inventory doesn't own `product_variants` (Catalog does) but `SoldOutError`
 * must report the sku/size, not a bare variantId (spec "Internal
 * functions": `reserveStock` throws `SoldOutError { sku, size }`). This
 * port is a read-only cross-context lookup into Catalog's table — the
 * mirror image of Catalog's own `VariantStockReader` port, which will
 * eventually read from this module instead.
 */
export interface VariantIdentityReader {
  getIdentity(variantId: string): Promise<VariantIdentity | null>;
}
