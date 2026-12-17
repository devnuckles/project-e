import { Inject, Injectable } from "@nestjs/common";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import type { DeliveryZoneRepository } from "../domain/ports/delivery-zone.repository";
import { RateLimitedError, UnsupportedDeliveryZoneError } from "../domain/ordering.errors";
import type { DeliveryZone } from "../domain/ordering.types";
import { ORDERING_TOKENS } from "../ordering.tokens";
import type { OrderingConfig } from "./ordering-config";

export interface GetCheckoutQuoteInput {
  readonly district: string;
  readonly thana: string;
  readonly ip: string;
  readonly now: Date;
}

/**
 * specs/checkout.md #5: `POST /checkout/quote` — delivery charge, COD
 * availability and advance-required flag for a district/thana, computed
 * server-side from admin delivery-zone settings (re-shown before the order
 * is placed, identical to what the product page showed earlier).
 *
 * Rate limited per IP only: the spec's Security notes mention "per IP and
 * per phone on checkout/order and checkout/quote," but the quote endpoint's
 * own request shape (district/thana only, per the endpoint table) never
 * carries a phone number — there's nothing to key a per-phone limiter on at
 * this step. Documented judgment call: quote is IP-only; the phone-scoped
 * limit applies where the spec can actually supply a phone, i.e.
 * `PlaceOrder`.
 */
@Injectable()
export class GetCheckoutQuote {
  constructor(
    @Inject(ORDERING_TOKENS.DeliveryZoneRepository) private readonly deliveryZones: DeliveryZoneRepository,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(ORDERING_TOKENS.Config) private readonly config: OrderingConfig
  ) {}

  async execute(input: GetCheckoutQuoteInput): Promise<DeliveryZone> {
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
    return zone;
  }
}
