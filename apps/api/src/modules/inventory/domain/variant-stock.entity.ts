export interface VariantStockProps {
  readonly variantId: string;
  readonly onHand: number;
  readonly reserved: number;
  readonly updatedAt: Date;
}

/**
 * specs/stock-reservation.md #1: one row per variant, the fast read path.
 * `stock_ledger` is the append-only source of truth for every movement —
 * this row is always derivable by replaying it, kept denormalized only for
 * speed.
 */
export class VariantStock {
  constructor(private readonly props: VariantStockProps) {}

  get variantId(): string {
    return this.props.variantId;
  }

  get onHand(): number {
    return this.props.onHand;
  }

  get reserved(): number {
    return this.props.reserved;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  /** Derived, never stored separately — also enforced by the table's CHECK constraint (spec's Data/API section). */
  get available(): number {
    return this.props.onHand - this.props.reserved;
  }

  toProps(): VariantStockProps {
    return { ...this.props };
  }
}
