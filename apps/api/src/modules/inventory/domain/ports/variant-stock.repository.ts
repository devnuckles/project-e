import type { VariantStock } from "../variant-stock.entity";

/**
 * `variant_stock` table port (specs/stock-reservation.md #1, #3, #5, #6,
 * #9). The write methods are only ever called through an
 * `InventoryUnitOfWork` transaction's `tx.variantStock` — there is no
 * standalone "just mutate stock" path, by design (spec #12: one shared
 * mechanism, no channel gets its own copy).
 */
export interface VariantStockRepository {
  findById(variantId: string): Promise<VariantStock | null>;
  findByIds(variantIds: readonly string[]): Promise<ReadonlyMap<string, VariantStock>>;

  /**
   * `UPDATE variant_stock SET reserved = reserved + :qty WHERE variant_id =
   * :id AND on_hand - reserved >= :qty` (spec #3). Returns true iff it
   * affected exactly one row; false means this line is sold out — the
   * caller (ReserveStock) must abort the whole transaction, not just this
   * line.
   */
  tryReserve(variantId: string, qty: number): Promise<boolean>;

  /** `UPDATE variant_stock SET reserved = reserved - :qty ...` (spec #5). */
  release(variantId: string, qty: number): Promise<void>;

  /** `UPDATE variant_stock SET on_hand = on_hand - :qty, reserved = reserved - :qty ...` (spec #6). */
  deduct(variantId: string, qty: number): Promise<void>;

  /**
   * Adjusts `on_hand` by the signed `delta` (spec #9). Must reject — with
   * `StockBelowReservedError`, not a generic/leaking DB error — a delta
   * that would drop `on_hand` below the variant's current `reserved`
   * count. Throws `NotFoundDomainError` if the variant has no stock row.
   */
  adjustOnHand(variantId: string, delta: number): Promise<VariantStock>;
}
