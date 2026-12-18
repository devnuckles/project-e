import { Body, Controller, Get, Param, Post, Query, Res, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { BookCourier } from "../application/book-courier";
import { BulkBookCourier } from "../application/bulk-book-courier";
import { toCourierBookingResponse } from "../application/courier-read-models";
import { GenerateCourierLabel } from "../application/generate-courier-label";
import { GetCourierBookingForOrder } from "../application/get-courier-booking-for-order";
import { RefreshCourierStatus } from "../application/refresh-courier-status";
import { RetryManualCourierBooking } from "../application/retry-manual-courier-booking";
import { BookCourierDto } from "./dto/book-courier.dto";
import { BulkBookCourierDto } from "./dto/bulk-book-courier.dto";

/**
 * specs/courier-booking.md "Data and API" endpoint table, PRD "Courier
 * booking and labels" permission row (Owner Full, Manager Full, Order desk
 * View, Packer Full). Every route below carries its own explicit
 * `@Roles(...)` — `RolesGuard` treats a route with none at all as open to
 * any authenticated role (see that guard's own docblock), so omitting it
 * here would silently widen access.
 */
const BOOKING_ROLES = ["owner", "manager", "packer"] as const;
const REFRESH_ROLES = ["owner", "manager", "packer", "order_desk"] as const;

@ApiTags("admin-courier")
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class CourierAdminController {
  constructor(
    private readonly bookCourier: BookCourier,
    private readonly bulkBookCourier: BulkBookCourier,
    private readonly refreshCourierStatus: RefreshCourierStatus,
    private readonly retryManualCourierBooking: RetryManualCourierBooking,
    private readonly generateCourierLabel: GenerateCourierLabel,
    private readonly getCourierBookingForOrder: GetCourierBookingForOrder
  ) {}

  @Get("admin/orders/:id/courier")
  @Roles(...REFRESH_ROLES)
  @ApiOperation({ summary: "The currently stored booking for this order, if any — never calls a courier gateway (admin UI read)" })
  async get(@Param("id") id: string) {
    const booking = await this.getCourierBookingForOrder.execute(id);
    return booking ? toCourierBookingResponse(booking) : null;
  }

  @Post("admin/orders/:id/courier/book")
  @Roles(...BOOKING_ROLES)
  @ApiOperation({ summary: "Book a single packed order with a courier (#1-#4, #6, #12)" })
  async book(@Param("id") id: string, @Body() dto: BookCourierDto, @CurrentUser() user: AccessTokenClaims) {
    const { booking } = await this.bookCourier.execute({
      orderId: id,
      courierOverride: dto.courier,
      actorId: user.sub,
      now: new Date(),
    });
    return toCourierBookingResponse(booking);
  }

  @Post("admin/orders/bulk/courier/book")
  @Roles(...BOOKING_ROLES)
  @ApiOperation({ summary: "Bulk-book multiple packed orders; never all-or-nothing (#5/#22)" })
  async bulkBook(@Body() dto: BulkBookCourierDto, @CurrentUser() user: AccessTokenClaims) {
    return this.bulkBookCourier.execute({
      orderIds: dto.order_ids,
      courierOverride: dto.courier,
      actorId: user.sub,
      now: new Date(),
    });
  }

  @Post("admin/orders/:id/courier/retry")
  @Roles(...BOOKING_ROLES)
  @ApiOperation({
    summary: "Retry a booking stuck in queued_for_retry/needs_manual_retry in place — never inserts a new booking row (#7)",
  })
  async retry(@Param("id") id: string, @CurrentUser() user: AccessTokenClaims) {
    const { booking } = await this.retryManualCourierBooking.execute({ orderId: id, actorId: user.sub, now: new Date() });
    return toCourierBookingResponse(booking);
  }

  @Post("admin/orders/:id/courier/refresh")
  @Roles(...REFRESH_ROLES)
  @ApiOperation({ summary: "Call the courier's tracking endpoint and store the latest status (#8) — Order desk may trigger this too" })
  async refresh(@Param("id") id: string, @CurrentUser() user: AccessTokenClaims) {
    const { booking } = await this.refreshCourierStatus.execute({ orderId: id, actorId: user.sub, now: new Date() });
    return toCourierBookingResponse(booking);
  }

  @Get("admin/orders/:id/courier/label")
  @Roles(...BOOKING_ROLES)
  @ApiOperation({ summary: "4x6 courier label PDF, or ?kind=invoice for the A4 invoice/packing slip (#11)" })
  async label(@Param("id") id: string, @Query("kind") kind: "label" | "invoice" | undefined, @Res() res: Response) {
    const resolvedKind = kind === "invoice" ? "invoice" : "label";
    const buffer = await this.generateCourierLabel.execute({ orderId: id, kind: resolvedKind });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="courier-${resolvedKind}-${id}.pdf"`);
    res.send(buffer);
  }
}
