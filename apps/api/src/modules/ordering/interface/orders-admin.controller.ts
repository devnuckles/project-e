import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { CancelOrder } from "../application/cancel-order";
import { ConfirmOrder } from "../application/confirm-order";
import { GetOrderForAdmin } from "../application/get-order-for-admin";
import { ListOrdersForAdmin } from "../application/list-orders-for-admin";
import { CancelOrderDto } from "./dto/cancel-order.dto";
import { ListAdminOrdersQueryDto } from "./dto/list-admin-orders.query.dto";

/**
 * specs/order-management.md — the staff-facing half of specs/checkout.md,
 * that spec explicitly deferred. `RolesGuard` returns `true` (any
 * authenticated role, including content_editor) when a route has no
 * `@Roles()` at all — see roles.guard.ts. The spec's permissions table
 * excludes Content editor even from the read-only list/detail routes, so
 * those routes need an explicit `@Roles(...VIEW_ROLES)` too, not just the
 * class-level guards.
 */
const VIEW_ROLES = ["owner", "manager", "order_desk", "packer", "support"] as const;
const ACTION_ROLES = ["owner", "manager", "order_desk"] as const;

@ApiTags("admin-orders")
@ApiBearerAuth()
@Controller("admin/orders")
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersAdminController {
  constructor(
    private readonly listOrdersForAdmin: ListOrdersForAdmin,
    private readonly getOrderForAdmin: GetOrderForAdmin,
    private readonly confirmOrder: ConfirmOrder,
    private readonly cancelOrder: CancelOrder
  ) {}

  @Get()
  @Roles(...VIEW_ROLES)
  @ApiOperation({
    summary:
      "List/filter/search orders (#1). The confirmation queue is this same list with status=pending_confirmation&sort=oldest (#2).",
  })
  async list(@Query() query: ListAdminOrdersQueryDto) {
    return this.listOrdersForAdmin.execute({
      status: query.status,
      source: query.source,
      search: query.search,
      sort: query.sort,
    });
  }

  @Get(":id")
  @Roles(...VIEW_ROLES)
  @ApiOperation({ summary: "Order detail — items, totals, customer/address, payment, risk flags (#3)" })
  async get(@Param("id") id: string) {
    return this.getOrderForAdmin.execute(id);
  }

  @Post(":id/confirm")
  @Roles(...ACTION_ROLES)
  @ApiOperation({ summary: "Confirm a pending_confirmation order; a safe no-op if it already moved on (#4)" })
  async confirm(@Param("id") id: string, @CurrentUser() user: AccessTokenClaims) {
    return this.confirmOrder.execute({ orderId: id, now: new Date(), actorId: user.sub });
  }

  @Post(":id/cancel")
  @Roles(...ACTION_ROLES)
  @ApiOperation({ summary: "Cancel a pending_confirmation or confirmed order with a reason, releasing stock (#5/#6)" })
  async cancel(@Param("id") id: string, @Body() dto: CancelOrderDto, @CurrentUser() user: AccessTokenClaims) {
    return this.cancelOrder.execute({
      orderId: id,
      reason: dto.reason,
      now: new Date(),
      actorId: user.sub,
      allowFromConfirmed: true,
    });
  }
}
