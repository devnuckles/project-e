import type { Coupon } from "../domain/coupon.types";

/** specs/coupons.md #9: the admin-facing list/create/update response shape — the raw entity with no change, exposed explicitly so a future field added to the entity doesn't leak unannounced. */
export interface CouponResponse {
  readonly id: string;
  readonly code: string;
  readonly type: Coupon["type"];
  readonly value: number;
  readonly minOrderPoisha: number | null;
  readonly maxUsesTotal: number | null;
  readonly usesTotal: number;
  readonly maxUsesPerCustomer: number | null;
  readonly validFrom: string | null;
  readonly validUntil: string | null;
  readonly scope: Coupon["scope"];
  readonly scopeIds: readonly string[];
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export function toCouponResponse(coupon: Coupon): CouponResponse {
  const props = coupon.toProps();
  return {
    id: props.id,
    code: props.code,
    type: props.type,
    value: props.value,
    minOrderPoisha: props.minOrderPoisha,
    maxUsesTotal: props.maxUsesTotal,
    usesTotal: props.usesTotal,
    maxUsesPerCustomer: props.maxUsesPerCustomer,
    validFrom: props.validFrom ? props.validFrom.toISOString() : null,
    validUntil: props.validUntil ? props.validUntil.toISOString() : null,
    scope: props.scope,
    scopeIds: props.scopeIds,
    active: props.active,
    createdAt: props.createdAt.toISOString(),
    updatedAt: props.updatedAt.toISOString(),
  };
}
