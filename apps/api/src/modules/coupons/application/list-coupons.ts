import { Inject, Injectable } from "@nestjs/common";
import { COUPONS_TOKENS } from "../coupons.tokens";
import type { Coupon } from "../domain/coupon.types";
import type { CouponRepository } from "../domain/ports/coupon.repository";

/** specs/coupons.md #9: GET /admin/coupons — list with live usage count (Coupon.usesTotal). */
@Injectable()
export class ListCoupons {
  constructor(@Inject(COUPONS_TOKENS.CouponRepository) private readonly coupons: CouponRepository) {}

  async execute(): Promise<readonly Coupon[]> {
    return this.coupons.list();
  }
}
