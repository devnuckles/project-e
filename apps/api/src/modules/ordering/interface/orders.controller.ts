import { Controller, Get, Param, Query, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { GetOrderForTracking } from "../application/get-order-for-tracking";
import { toOrderResponse, type OrderResponse } from "../application/ordering-read-models";
import { OrderTrackingQueryDto } from "./dto/order-tracking.query.dto";

/** specs/checkout.md "Data and API": GET /orders/:order_number?phone= — confirmation/tracking lookup, ownership-gated by phone. */
@ApiTags("orders")
@Controller("orders")
export class OrdersController {
  constructor(private readonly getOrderForTracking: GetOrderForTracking) {}

  @Get(":orderNumber")
  @ApiOperation({ summary: "Order confirmation/tracking lookup (phone must match — ownership check)" })
  async getByOrderNumber(
    @Param("orderNumber") orderNumber: string,
    @Query() query: OrderTrackingQueryDto,
    @Req() req: Request
  ): Promise<OrderResponse> {
    const found = await this.getOrderForTracking.execute({
      orderNumber,
      phone: query.phone,
      ip: clientIp(req),
      now: new Date(),
    });
    return toOrderResponse(found);
  }
}

function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}
