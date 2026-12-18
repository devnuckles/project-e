import { Inject, Injectable } from "@nestjs/common";
import { GetVariantForOrder } from "../../catalog/application/get-variant-for-order";
import { ValidateCoupon } from "../../coupons/application/validate-coupon";
import { DomainError } from "../../shared/domain/domain-error";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import { calculateDeliveryCharge, sumShippableWeightGrams } from "./calculate-delivery-charge";
import type { DeliveryZoneRepository } from "../domain/ports/delivery-zone.repository";
import type { ShippingSettingsRepository } from "../domain/ports/shipping-settings.repository";
import { RateLimitedError, UnsupportedDeliveryZoneError, VariantNotPurchasableError } from "../domain/ordering.errors";
import type { DeliveryZone, DeliveryZoneChargeType } from "../domain/ordering.types";
import { ORDERING_TOKENS } from "../ordering.tokens";
import type { OrderingConfig } from "./ordering-config";

export interface GetCheckoutQuoteLineInput {
  readonly variantId: string;
  readonly quantity: number;
}

export interface GetCheckoutQuoteInput {
  readonly district: string;
  readonly thana: string;
  readonly lines: readonly GetCheckoutQuoteLineInput[];
  readonly couponCode?: string;
  /** See validate-coupon.ts's ValidateCouponInput docblock — optional, used only for the per-customer-limit check. */
  readonly customerPhone?: string;
  readonly ip: string;
  readonly now: Date;
}

export interface GetCheckoutQuoteResult {
  readonly zone: DeliveryZone;
  readonly chargeType: DeliveryZoneChargeType;
  readonly deliveryChargePoisha: number;
  readonly subtotalPoisha: number;
  readonly coupon: { readonly code: string; readonly discountPoisha: number } | null;
  /** Null when no coupon_code was sent, or when one was sent and accepted. Set to the specific, non-enumerating reason (specs/coupons.md #3) when a sent code was rejected — never blocks the quote itself. */
  readonly couponRejectionReason: string | null;
}

/**
 * specs/checkout.md #5/#5a/#18: `POST /checkout/quote` — delivery charge
 * (now computed per the zone's charge_type, #5a), COD availability/advance
 * flag (still read off `zone`, unchanged), and coupon discount/rejection
 * reason (#18), computed server-side from admin delivery-zone/shipping
 * settings and the cart's own lines — the subtotal is always recomputed
 * from Catalog's `GetVariantForOrder`, never trusted from the client (same
 * "never trust a client-sent price" rule PlaceOrder already follows).
 *
 * Rate limited per IP only: the spec's Security notes mention "per IP and
 * per phone on checkout/order and checkout/quote," but the quote endpoint's
 * own request shape never carries a phone the same way `PlaceOrder` does
 * (see `customerPhone`'s optional docblock above) — documented judgment
 * call, unchanged from before this task.
 */
@Injectable()
export class GetCheckoutQuote {
  constructor(
    @Inject(ORDERING_TOKENS.DeliveryZoneRepository) private readonly deliveryZones: DeliveryZoneRepository,
    @Inject(ORDERING_TOKENS.ShippingSettingsRepository) private readonly shippingSettings: ShippingSettingsRepository,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(ORDERING_TOKENS.Config) private readonly config: OrderingConfig,
    private readonly getVariantForOrder: GetVariantForOrder,
    private readonly validateCoupon: ValidateCoupon
  ) {}

  async execute(input: GetCheckoutQuoteInput): Promise<GetCheckoutQuoteResult> {
    const allowed = await this.rateLimiter.consume(
      `checkout-quote:ip:${input.ip}`,
      this.config.quoteRateLimit.perIp,
      input.now
    );
    if (!allowed) throw new RateLimitedError();

    const zone = await this.deliveryZones.findByDistrictThana(input.district, input.thana);
    if (!zone) {
      throw new UnsupportedDeliveryZoneError(input.district, input.thana);
    }

    const variantInfo = await this.getVariantForOrder.executeBulk(input.lines.map((l) => l.variantId));
    let subtotalPoisha = 0;
    const couponLines: { categoryId: string; productId: string; lineTotalPoisha: number }[] = [];
    const shippableLines: { quantity: number; shippingWeightGrams: number | null }[] = [];
    for (const line of input.lines) {
      const info = variantInfo.get(line.variantId);
      if (!info) throw new VariantNotPurchasableError(line.variantId);
      const lineTotalPoisha = info.pricePoisha * line.quantity;
      subtotalPoisha += lineTotalPoisha;
      couponLines.push({ categoryId: info.categoryId, productId: info.productId, lineTotalPoisha });
      shippableLines.push({ quantity: line.quantity, shippingWeightGrams: info.shippingWeightGrams });
    }
    const totalWeightGrams = sumShippableWeightGrams(shippableLines, this.config.defaultItemWeightGrams);

    const shipping = await this.shippingSettings.get();
    const { chargeType, deliveryChargePoisha } = calculateDeliveryCharge({
      zone,
      totalWeightGrams,
      subtotalPoisha,
      freeShippingThresholdPoisha: shipping.freeShippingThresholdPoisha,
    });

    let coupon: GetCheckoutQuoteResult["coupon"] = null;
    let couponRejectionReason: string | null = null;
    if (input.couponCode) {
      try {
        const result = await this.validateCoupon.execute({
          code: input.couponCode,
          lines: couponLines,
          subtotalPoisha,
          customerPhone: input.customerPhone,
          now: input.now,
        });
        coupon = { code: result.coupon.code, discountPoisha: result.discountPoisha };
      } catch (err) {
        if (err instanceof DomainError) {
          couponRejectionReason = err.message;
        } else {
          throw err;
        }
      }
    }

    return { zone, chargeType, deliveryChargePoisha, subtotalPoisha, coupon, couponRejectionReason };
  }
}
