import { Inject, Injectable } from "@nestjs/common";
import { COUPONS_TOKENS } from "../coupons.tokens";
import {
  CouponInactiveError,
  CouponMinOrderNotMetError,
  CouponNotFoundError,
  CouponOutsideValidityWindowError,
  CouponPerCustomerLimitReachedError,
  CouponScopeMismatchError,
  CouponUsageLimitReachedError,
} from "../domain/coupon.errors";
import type { CouponRepository } from "../domain/ports/coupon.repository";
import type { Coupon } from "../domain/coupon.types";

export interface ValidateCouponLine {
  readonly categoryId: string;
  readonly productId: string;
  readonly lineTotalPoisha: number;
}

export interface ValidateCouponInput {
  readonly code: string;
  readonly lines: readonly ValidateCouponLine[];
  readonly subtotalPoisha: number;
  /**
   * specs/coupons.md #3's last check (per-customer limit) needs a phone.
   * Optional because specs/checkout.md's quote endpoint historically has no
   * phone in its request shape (see get-checkout-quote.ts's rate-limit
   * docblock) — a documented judgment call: when omitted, the quote-time
   * preview skips only this one check (everything else in #3 still runs);
   * PlaceOrder always has a phone by this point and runs the full check.
   */
  readonly customerPhone?: string;
  readonly now: Date;
}

export interface ValidateCouponResult {
  readonly coupon: Coupon;
  readonly discountPoisha: number;
}

/**
 * specs/coupons.md #3/#4: the read-only validate+compute-discount check
 * shared by `POST /checkout/quote` and `PlaceOrder`'s own re-validation
 * (#5/#6) — never mutates anything. Checks run in the spec's exact order so
 * the first failure is always the most relevant one to report.
 */
@Injectable()
export class ValidateCoupon {
  constructor(@Inject(COUPONS_TOKENS.CouponRepository) private readonly coupons: CouponRepository) {}

  async execute(input: ValidateCouponInput): Promise<ValidateCouponResult> {
    const code = input.code.trim().toUpperCase();
    const coupon = await this.coupons.findByCode(code);
    if (!coupon) throw new CouponNotFoundError();
    if (!coupon.active) throw new CouponInactiveError();

    if (coupon.validFrom && input.now < coupon.validFrom) {
      throw new CouponOutsideValidityWindowError("not_started");
    }
    if (coupon.validUntil && input.now > coupon.validUntil) {
      throw new CouponOutsideValidityWindowError("expired");
    }

    if (coupon.minOrderPoisha !== null && input.subtotalPoisha < coupon.minOrderPoisha) {
      throw new CouponMinOrderNotMetError(coupon.minOrderPoisha);
    }

    const matchingSubtotalPoisha = matchingSubtotal(coupon, input.lines, input.subtotalPoisha);
    if (coupon.scope !== "all" && matchingSubtotalPoisha <= 0) {
      throw new CouponScopeMismatchError();
    }

    if (coupon.maxUsesTotal !== null && coupon.usesTotal >= coupon.maxUsesTotal) {
      throw new CouponUsageLimitReachedError();
    }

    if (coupon.maxUsesPerCustomer !== null && input.customerPhone) {
      const used = await this.coupons.countRedemptionsForCustomer(coupon.id, input.customerPhone);
      if (used >= coupon.maxUsesPerCustomer) {
        throw new CouponPerCustomerLimitReachedError();
      }
    }

    const rawDiscount =
      coupon.type === "percent"
        ? Math.round((matchingSubtotalPoisha * coupon.value) / 100)
        : Math.min(coupon.value, matchingSubtotalPoisha);
    // specs/coupons.md #4: "never exceeds the order's own subtotal_poisha."
    const discountPoisha = Math.max(0, Math.min(rawDiscount, input.subtotalPoisha));

    return { coupon, discountPoisha };
  }
}

function matchingSubtotal(coupon: Coupon, lines: readonly ValidateCouponLine[], subtotalPoisha: number): number {
  if (coupon.scope === "all") return subtotalPoisha;
  const ids = new Set(coupon.scopeIds);
  return lines
    .filter((line) => ids.has(coupon.scope === "category" ? line.categoryId : line.productId))
    .reduce((sum, line) => sum + line.lineTotalPoisha, 0);
}
