import { Body, Controller, Get, Param, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { ListCourierDistrictDefaults } from "../application/list-courier-district-defaults";
import { SetCourierDistrictDefault } from "../application/set-courier-district-default";
import { SetCourierDistrictDefaultDto } from "./dto/set-courier-district-default.dto";

/**
 * specs/courier-booking.md #2's settings surface — not in the spec's own
 * endpoint table (only booking/refresh/label/webhooks are listed there),
 * added per this task's explicit instruction since #2's behaviour ("the
 * default courier for an order is looked up from the admin's per-district
 * default-courier setting") needs somewhere admin-editable to live.
 * Owner/Manager, per the PRD's "Courier booking and labels" permission row.
 */
@ApiTags("admin-courier-settings")
@ApiBearerAuth()
@Controller("admin/settings/courier-district-defaults")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner", "manager")
export class CourierDistrictDefaultsController {
  constructor(
    private readonly listCourierDistrictDefaults: ListCourierDistrictDefaults,
    private readonly setCourierDistrictDefault: SetCourierDistrictDefault
  ) {}

  @Get()
  @ApiOperation({ summary: "List every district's configured default courier" })
  async list() {
    return this.listCourierDistrictDefaults.execute();
  }

  @Put(":district")
  @ApiOperation({ summary: "Set (or change) a district's default courier" })
  async set(
    @Param("district") district: string,
    @Body() dto: SetCourierDistrictDefaultDto,
    @CurrentUser() user: AccessTokenClaims
  ) {
    return this.setCourierDistrictDefault.execute({ district, courier: dto.courier, actorId: user.sub });
  }
}
