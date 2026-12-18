import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { GetShippingSettings } from "../application/get-shipping-settings";
import { UpdateShippingSettings } from "../application/update-shipping-settings";
import { UpdateShippingSettingsDto } from "./dto/shipping-settings.dto";

/** specs/checkout.md #5a: GET/PUT /admin/settings/shipping — the single free-shipping-threshold setting, Owner/Manager-gated. */
@ApiTags("admin-settings")
@ApiBearerAuth()
@Controller("admin/settings/shipping")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner", "manager")
export class ShippingSettingsAdminController {
  constructor(
    private readonly getShippingSettings: GetShippingSettings,
    private readonly updateShippingSettings: UpdateShippingSettings
  ) {}

  @Get()
  @ApiOperation({ summary: "Read the store-wide free-shipping threshold" })
  async get() {
    return this.getShippingSettings.execute();
  }

  @Put()
  @ApiOperation({ summary: "Set (or clear) the store-wide free-shipping threshold" })
  async update(@Body() dto: UpdateShippingSettingsDto, @CurrentUser() user: AccessTokenClaims) {
    return this.updateShippingSettings.execute({
      freeShippingThresholdPoisha: dto.freeShippingThresholdPoisha ?? null,
      actorId: user.sub,
    });
  }
}
