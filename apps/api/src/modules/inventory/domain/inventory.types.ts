export const MOVEMENT_TYPES = ["purchase", "reserve", "release", "sale", "return", "adjustment"] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const REFERENCE_TYPES = ["order", "lot", "adjustment"] as const;
export type ReferenceType = (typeof REFERENCE_TYPES)[number];

export const ADJUSTMENT_REASONS = ["damage", "count_correction", "other"] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];

/** One line of a multi-line order's reservation/release/deduction (specs/stock-reservation.md #4). */
export interface StockMovementLine {
  readonly variantId: string;
  readonly qty: number;
}

export interface Pagination {
  readonly page: number;
  readonly pageSize: number;
}

/**
 * specs/stock-reservation.md #36: `quantity` is a signed integer. The spec
 * doesn't pin down what the sign means, so this is a judgment call: the
 * sign records the delta applied to whichever single counter that movement
 * type's SQL primarily touches —
 *   purchase:   +qty  (on_hand increases)
 *   reserve:    +qty  (reserved increases)
 *   release:    -qty  (reserved decreases)
 *   sale:       -qty  (on_hand decreases; reserved also decreases by the
 *                       same amount, but "sale" is reported from on_hand's
 *                       point of view, the warehouse count)
 *   return:     +qty  (units physically came back; logged per #8 even
 *                       though on_hand isn't touched until a manual restock)
 *   adjustment: the caller's own signed delta, applied to on_hand as-is
 * This keeps every row's sign a literal, direct readout of "which way did a
 * real counter move for this movement" — the reading a human skimming the
 * ledger will assume by default — rather than some derived "effect on
 * available" figure that breaks down for `sale` (available doesn't change
 * at sale time; it already dropped when the unit was reserved).
 */
export interface NewStockLedgerEntry {
  readonly variantId: string;
  readonly movementType: MovementType;
  readonly quantity: number;
  readonly referenceType: ReferenceType;
  readonly referenceId: string;
  readonly note?: string | null;
  readonly createdBy?: string | null;
}
