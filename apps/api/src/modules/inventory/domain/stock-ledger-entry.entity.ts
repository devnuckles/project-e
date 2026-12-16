import type { MovementType, ReferenceType } from "./inventory.types";

export interface StockLedgerEntryProps {
  readonly id: string;
  readonly variantId: string;
  readonly movementType: MovementType;
  readonly quantity: number;
  readonly referenceType: ReferenceType;
  readonly referenceId: string;
  readonly note: string | null;
  readonly createdBy: string | null;
  readonly createdAt: Date;
}

/**
 * specs/stock-reservation.md #36: insert-only. There is deliberately no
 * "update" method on this entity and no update/delete method on its
 * repository port — immutability is modelled in the type, not just assumed
 * by convention, mirroring the migration's `REVOKE UPDATE, DELETE`.
 */
export class StockLedgerEntry {
  constructor(private readonly props: StockLedgerEntryProps) {}

  get id(): string {
    return this.props.id;
  }

  get variantId(): string {
    return this.props.variantId;
  }

  get movementType(): MovementType {
    return this.props.movementType;
  }

  get quantity(): number {
    return this.props.quantity;
  }

  get referenceType(): ReferenceType {
    return this.props.referenceType;
  }

  get referenceId(): string {
    return this.props.referenceId;
  }

  get note(): string | null {
    return this.props.note;
  }

  get createdBy(): string | null {
    return this.props.createdBy;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  toProps(): StockLedgerEntryProps {
    return { ...this.props };
  }
}
