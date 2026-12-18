export interface BannerProps {
  readonly id: string;
  readonly mediaUrl: string;
  readonly altText: string | null;
  readonly headline: string;
  readonly linkTarget: string;
  readonly startsAt: Date | null;
  readonly endsAt: Date | null;
  readonly active: boolean;
  readonly sortOrder: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Aggregate root for one home-page banner (specs/merchandising.md #6-#9).
 * Ephemeral marketing content, not a financial/audit ledger — hard delete is
 * fine (unlike stock_ledger/audit_log).
 */
export class Banner {
  constructor(private readonly props: BannerProps) {}

  get id(): string {
    return this.props.id;
  }

  get sortOrder(): number {
    return this.props.sortOrder;
  }

  /** specs/merchandising.md #7: the exact live-window check, reused by both the repository query and any in-process check. */
  isLiveAt(now: Date): boolean {
    if (!this.props.active) return false;
    if (this.props.startsAt && now < this.props.startsAt) return false;
    if (this.props.endsAt && now > this.props.endsAt) return false;
    return true;
  }

  withUpdated(patch: Partial<Omit<BannerProps, "id" | "createdAt">>): Banner {
    return new Banner({ ...this.props, ...patch, updatedAt: new Date() });
  }

  toProps(): BannerProps {
    return { ...this.props };
  }
}
