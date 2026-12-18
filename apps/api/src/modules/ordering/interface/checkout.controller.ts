import { BadRequestException, Body, Controller, HttpCode, HttpStatus, Inject, Post, Req } from "@nestjs/common";
import { ApiHeader, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import type { TokenService } from "../../identity/domain/ports/token.service";
import { IDENTITY_TOKENS } from "../../identity/identity.tokens";
import { GetCheckoutQuote, type GetCheckoutQuoteResult } from "../application/get-checkout-quote";
import { PlaceOrder } from "../application/place-order";
import { toOrderResponse, type OrderResponse } from "../application/ordering-read-models";
import { Order } from "../domain/order.entity";
import { OrderItem } from "../domain/order-item.entity";
import { CheckoutQuoteDto } from "./dto/checkout-quote.dto";
import { PlaceOrderDto } from "./dto/place-order.dto";

/**
 * specs/checkout.md "Data and API": POST /checkout/quote, POST
 * /checkout/order. Both public, rate-limited (enforced inside the use
 * cases themselves, per IdentityConfig's precedent — see
 * get-checkout-quote.ts/place-order.ts).
 */
@ApiTags("checkout")
@Controller("checkout")
export class CheckoutController {
  constructor(
    private readonly getCheckoutQuote: GetCheckoutQuote,
    private readonly placeOrder: PlaceOrder,
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService
  ) {}

  @Post("quote")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Delivery charge (#5a), subtotal and coupon discount (#18) for a district/thana + cart" })
  async quote(@Body() dto: CheckoutQuoteDto, @Req() req: Request): Promise<GetCheckoutQuoteResult> {
    return this.getCheckoutQuote.execute({
      district: dto.district,
      thana: dto.thana,
      lines: dto.lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
      couponCode: dto.couponCode,
      customerPhone: dto.phone,
      ip: clientIp(req),
      now: new Date(),
    });
  }

  @Post("order")
  @ApiOperation({ summary: "Create an order (requires Idempotency-Key header)" })
  @ApiHeader({ name: "Idempotency-Key", required: true })
  async placeOrderEndpoint(@Body() dto: PlaceOrderDto, @Req() req: Request): Promise<OrderResponse> {
    const idempotencyKey = req.headers["idempotency-key"];
    if (typeof idempotencyKey !== "string" || idempotencyKey.trim().length === 0) {
      throw new BadRequestException("Idempotency-Key header is required.");
    }

    const result = await this.placeOrder.execute({
      idempotencyKey,
      source: "website",
      customerName: dto.customerName,
      customerPhone: dto.customerPhone,
      addressLine: dto.addressLine,
      district: dto.district,
      thana: dto.thana,
      lines: dto.lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
      paymentMethod: dto.paymentMethod,
      consentTermsAccepted: dto.consentTermsAccepted,
      consentMarketingAccepted: dto.consentMarketingAccepted,
      couponCode: dto.couponCode,
      authenticatedCustomerPhone: this.authenticatedCustomerPhone(req),
      ip: clientIp(req),
      now: new Date(),
    });

    return toOrderResponse({
      order: new Order(result.order),
      items: result.items.map((item) => new OrderItem(item)),
    });
  }

  /**
   * specs/checkout.md #17: checkout stays public (no @UseGuards here) —
   * guest checkout is the default. A customer who did sign in may still
   * send their access token, which this reads optimistically: a missing or
   * invalid token is treated as "guest", never rejected here. Whether a
   * guest is actually allowed to proceed is PlaceOrder's own call, based on
   * the `checkout.guest_checkout` flag.
   */
  private authenticatedCustomerPhone(req: Request): string | null {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    const claims = this.tokens.verifyAccessToken(header.slice("Bearer ".length));
    return claims?.subjectType === "customer" ? claims.sub : null;
  }
}

function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}
