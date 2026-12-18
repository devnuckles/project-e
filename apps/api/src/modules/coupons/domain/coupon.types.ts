/** specs/coupons.md #1. */
export const COUPON_TYPES = ["percent", "fixed"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

/** specs/coupons.md #1: `all` always matches; `category`/`product` match against `scopeIds`. */
export const COUPON_SCOPES = ["all", "category", "product"] as const;
export type CouponScope = (typeof COUPON_SCOPES)[number];

export interface CouponProps {
  readonly id: string;
  /** Unique, stored uppercased (specs/coupons.md #1/#2). */
  readonly code: string;
  readonly type: CouponType;
  /** Percent: 1-100 integer. Fixed: positive poisha amount. Column name mirrors the migration's value_poisha_or_percent. */
  readonly value: number;
  readonly minOrderPoisha: number | null;
  readonly maxUsesTotal: number | null;
  /** Live usage count — specs/coupons.md #9's "how many times it's been used." */
  readonly usesTotal: number;
  readonly maxUsesPerCustomer: number | null;
  readonly validFrom: Date | null;
  readonly validUntil: Date | null;
  readonly scope: CouponScope;
  readonly scopeIds: readonly string[];
  readonly active: boolean;
  readonly createdBy: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Coupon aggregate root (specs/coupons.md). `usesTotal` is never mutated
 * directly on this object — it's owned by `CouponRepository.tryRedeem`'s
 * atomic conditional UPDATE, the same "the guard has to be enforced at the
 * database row-lock level" reasoning Ordering's `Order` entity docblock
 * gives for its own status transitions.
 */
export class Coupon {
  constructor(private readonly props: CouponProps) {}

  get id(): string {
    return this.props.id;
  }

  get code(): string {
    return this.props.code;
  }

  get type(): CouponType {
    return this.props.type;
  }

  get value(): number {
    return this.props.value;
  }

  get minOrderPoisha(): number | null {
    return this.props.minOrderPoisha;
  }

  get maxUsesTotal(): number | null {
    return this.props.maxUsesTotal;
  }

  get usesTotal(): number {
    return this.props.usesTotal;
  }

  get maxUsesPerCustomer(): number | null {
    return this.props.maxUsesPerCustomer;
  }

  get validFrom(): Date | null {
    return this.props.validFrom;
  }

  get validUntil(): Date | null {
    return this.props.validUntil;
  }

  get scope(): CouponScope {
    return this.props.scope;
  }

  get scopeIds(): readonly string[] {
    return this.props.scopeIds;
  }

  get active(): boolean {
    return this.props.active;
  }

  withUpdated(patch: Partial<Omit<CouponProps, "id" | "createdAt" | "usesTotal">>): Coupon {
    return new Coupon({ ...this.props, ...patch, updatedAt: new Date() });
  }

  toProps(): CouponProps {
    return { ...this.props };
  }
}
