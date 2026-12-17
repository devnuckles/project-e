import { BadRequestException, Body, Controller, HttpCode, HttpStatus, Post, Req } from "@nestjs/common";
import { ApiHeader, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { GetCheckoutQuote } from "../application/get-checkout-quote";
import { PlaceOrder } from "../application/place-order";
import { toOrderResponse, type OrderResponse } from "../application/ordering-read-models";
import { Order } from "../domain/order.entity";
import { OrderItem } from "../domain/order-item.entity";
import type { DeliveryZone } from "../domain/ordering.types";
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
    private readonly placeOrder: PlaceOrder
  ) {}

  @Post("quote")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Delivery charge, COD availability and advance-required flag for a district/thana" })
  async quote(@Body() dto: CheckoutQuoteDto, @Req() req: Request): Promise<DeliveryZone> {
    return this.getCheckoutQuote.execute({
      district: dto.district,
      thana: dto.thana,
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
      ip: clientIp(req),
      now: new Date(),
    });

    return toOrderResponse({
      order: new Order(result.order),
      items: result.items.map((item) => new OrderItem(item)),
    });
  }
}

function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}
