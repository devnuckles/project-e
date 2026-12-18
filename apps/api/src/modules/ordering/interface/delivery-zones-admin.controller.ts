import { Body, Controller, Get, Param, Post, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { ListDeliveryZones } from "../application/list-delivery-zones";
import { UpsertDeliveryZone } from "../application/upsert-delivery-zone";
import { DeliveryZoneDto } from "./dto/delivery-zone.dto";

/**
 * specs/checkout.md #5a's new admin CRUD — "Zones and the global threshold
 * are Owner/Manager-editable in Settings (new admin CRUD; none existed
 * before this change)." Only GET/PUT are in checkout.md's own endpoint
 * table; POST is added per this task's explicit instruction since an Owner
 * needs to add brand-new zones, not just edit seeded ones — see
 * upsert-delivery-zone.ts's docblock, same "documented ad-hoc addition"
 * precedent as courier-district-defaults.controller.ts.
 */
@ApiTags("admin-settings")
@ApiBearerAuth()
@Controller("admin/settings/delivery-zones")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner", "manager")
export class DeliveryZonesAdminController {
  constructor(
    private readonly listDeliveryZones: ListDeliveryZones,
    private readonly upsertDeliveryZone: UpsertDeliveryZone
  ) {}

  @Get()
  @ApiOperation({ summary: "List every delivery zone" })
  async list() {
    return this.listDeliveryZones.execute();
  }

  @Post()
  @ApiOperation({ summary: "Create a new delivery zone" })
  async create(@Body() dto: DeliveryZoneDto, @CurrentUser() user: AccessTokenClaims) {
    return this.upsertDeliveryZone.create({ ...toInput(dto), actorId: user.sub });
  }

  @Put(":id")
  @ApiOperation({ summary: "Edit a delivery zone" })
  async update(@Param("id") id: string, @Body() dto: DeliveryZoneDto, @CurrentUser() user: AccessTokenClaims) {
    return this.upsertDeliveryZone.update(id, { ...toInput(dto), actorId: user.sub });
  }
}

function toInput(dto: DeliveryZoneDto) {
  return {
    district: dto.district,
    thana: dto.thana,
    zoneName: dto.zoneName,
    chargeType: dto.chargeType,
    deliveryChargePoisha: dto.deliveryChargePoisha,
    perKgBasePoisha: dto.perKgBasePoisha ?? null,
    perKgRatePoisha: dto.perKgRatePoisha ?? null,
    codEnabled: dto.codEnabled,
    advanceRequired: dto.advanceRequired,
  };
}
