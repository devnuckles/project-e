import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { GetTrackingSettings } from "../application/get-tracking-settings";
import { UpdateTrackingSettings } from "../application/update-tracking-settings";
import { UpdateTrackingSettingsDto } from "./dto/update-tracking-settings.dto";

/**
 * PRD "Settings → Tracking (R1)". Owner/Manager, same level as store/legal
 * settings — these ids aren't credential-like (not a secret an attacker
 * could misuse), so this doesn't need Payment credentials' Owner-only
 * level or its encryption-at-rest treatment.
 */
@ApiTags("admin-store-settings")
@ApiBearerAuth()
@Controller("admin/settings/tracking")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner", "manager")
export class TrackingSettingsController {
  constructor(
    private readonly getTrackingSettings: GetTrackingSettings,
    private readonly updateTrackingSettings: UpdateTrackingSettings
  ) {}

  @Get()
  @ApiOperation({ summary: "Read tracking settings (Meta Pixel id, GA4 measurement id, enabled toggle)" })
  async get() {
    return this.getTrackingSettings.execute();
  }

  @Patch()
  @ApiOperation({ summary: "Partially update tracking settings" })
  async update(@Body() dto: UpdateTrackingSettingsDto, @CurrentUser() user: AccessTokenClaims) {
    return this.updateTrackingSettings.execute({ patch: dto, actorId: user.sub });
  }
}
