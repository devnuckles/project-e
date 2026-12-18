import { Body, Controller, Get, Param, Post, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { CreateCoupon } from "../application/create-coupon";
import { toCouponResponse } from "../application/coupon-read-model";
import { ListCoupons } from "../application/list-coupons";
import { UpdateCoupon } from "../application/update-coupon";
import { CreateCouponDto, UpdateCouponDto } from "./dto/coupon.dto";

/** specs/coupons.md "Data and API" — Owner/Manager only (PRD's Promotions-and-content row), same @Roles gate as CourierDistrictDefaultsController. */
@ApiTags("admin-coupons")
@ApiBearerAuth()
@Controller("admin/coupons")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner", "manager")
export class CouponsAdminController {
  constructor(
    private readonly listCoupons: ListCoupons,
    private readonly createCoupon: CreateCoupon,
    private readonly updateCoupon: UpdateCoupon
  ) {}

  @Get()
  @ApiOperation({ summary: "List coupons with their live usage count" })
  async list() {
    const coupons = await this.listCoupons.execute();
    return coupons.map(toCouponResponse);
  }

  @Post()
  @ApiOperation({ summary: "Create a coupon" })
  async create(@Body() dto: CreateCouponDto, @CurrentUser() user: AccessTokenClaims) {
    const coupon = await this.createCoupon.execute({
      code: dto.code,
      type: dto.type,
      value: dto.value,
      minOrderPoisha: dto.minOrderPoisha,
      maxUsesTotal: dto.maxUsesTotal,
      maxUsesPerCustomer: dto.maxUsesPerCustomer,
      validFrom: dto.validFrom ? new Date(dto.validFrom) : undefined,
      validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
      scope: dto.scope,
      scopeIds: dto.scopeIds,
      actorId: user.sub,
    });
    return toCouponResponse(coupon);
  }

  @Put(":id")
  @ApiOperation({ summary: "Edit a coupon, including the active toggle (no DELETE — deactivate instead)" })
  async update(@Param("id") id: string, @Body() dto: UpdateCouponDto, @CurrentUser() user: AccessTokenClaims) {
    const coupon = await this.updateCoupon.execute({
      id,
      code: dto.code,
      type: dto.type,
      value: dto.value,
      minOrderPoisha: dto.minOrderPoisha,
      maxUsesTotal: dto.maxUsesTotal,
      maxUsesPerCustomer: dto.maxUsesPerCustomer,
      validFrom: dto.validFrom === undefined ? undefined : dto.validFrom ? new Date(dto.validFrom) : null,
      validUntil: dto.validUntil === undefined ? undefined : dto.validUntil ? new Date(dto.validUntil) : null,
      scope: dto.scope,
      scopeIds: dto.scopeIds,
      active: dto.active,
      actorId: user.sub,
    });
    return toCouponResponse(coupon);
  }
}
