export interface BlockedBrandTermProps {
  readonly id: string;
  readonly term: string;
  readonly addedBy: string;
  readonly createdAt: Date;
}

/** specs/catalog.md #5. Editable allow/deny list — not append-only like audit_log/stock_ledger. */
export class BlockedBrandTerm {
  constructor(private readonly props: BlockedBrandTermProps) {}

  get id(): string {
    return this.props.id;
  }

  get term(): string {
    return this.props.term;
  }

  toProps(): BlockedBrandTermProps {
    return { ...this.props };
  }
}
