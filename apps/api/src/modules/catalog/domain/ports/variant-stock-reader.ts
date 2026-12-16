/**
 * specs/catalog.md #10, #11, #13. Inventory (variant_stock/stock_ledger,
 * per specs/stock-reservation.md) is the next bounded context to be built,
 * not yet built — this port is how Catalog will read live `available`
 * counts from it without a direct module dependency. Returns `null` when
 * the variant's stock status is unknown (today: always, via the stand-in
 * adapter) rather than faking a specific number.
 */
export interface VariantStockReader {
  getAvailable(variantId: string): Promise<number | null>;
  getAvailableBulk(variantIds: readonly string[]): Promise<ReadonlyMap<string, number | null>>;

  /** specs/catalog.md #13: how many units of this variant are currently reserved by open orders. Null when unknown. */
  getReserved(variantId: string): Promise<number | null>;
}
