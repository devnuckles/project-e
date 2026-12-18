import { Body, Controller, Get, Param, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import type { FeatureFlagView } from "../application/list-feature-flags";
import { ListFeatureFlags } from "../application/list-feature-flags";
import { SetFeatureFlag } from "../application/set-feature-flag";
import { SetFeatureFlagDto } from "./dto/set-feature-flag.dto";

/** specs/feature-flags.md — Owner-only, stricter than most admin screens, no exceptions. */
@ApiTags("admin-feature-flags")
@ApiBearerAuth()
@Controller("admin/feature-flags")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner")
export class FeatureFlagsAdminController {
  constructor(
    private readonly listFeatureFlags: ListFeatureFlags,
    private readonly setFeatureFlag: SetFeatureFlag
  ) {}

  @Get()
  @ApiOperation({ summary: "List every registered flag with its effective value (specs/feature-flags.md #2)" })
  async list(): Promise<readonly FeatureFlagView[]> {
    return this.listFeatureFlags.execute();
  }

  @Put(":key")
  @ApiOperation({ summary: "Toggle a registered flag (specs/feature-flags.md #3)" })
  async set(
    @Param("key") key: string,
    @Body() dto: SetFeatureFlagDto,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<void> {
    await this.setFeatureFlag.execute({ key, enabled: dto.enabled, actorId: user.sub });
  }
}
