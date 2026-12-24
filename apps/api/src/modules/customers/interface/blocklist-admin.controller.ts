import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { AddBlocklistedPhone } from "../application/add-blocklisted-phone";
import { ListBlocklistedPhones } from "../application/list-blocklisted-phones";
import { RemoveBlocklistedPhone } from "../application/remove-blocklisted-phone";
import { AddBlocklistedPhoneDto } from "./dto/add-blocklisted-phone.dto";

// PRD permissions table, "Customers and blocklist" row: Owner/Manager/Order
// desk get Full, Support gets View, Packer/Content editor get none.
const VIEW_ROLES = ["owner", "manager", "order_desk", "support"] as const;
const ACTION_ROLES = ["owner", "manager", "order_desk"] as const;

/** PRD "Customers → Blocklist (R1)" — the admin CRUD behind Ordering's `blocklisted_phone` risk flag (specs/checkout.md #10). */
@ApiTags("admin-customers")
@ApiBearerAuth()
@Controller("admin/blocklist")
@UseGuards(JwtAuthGuard, RolesGuard)
export class BlocklistAdminController {
  constructor(
    private readonly listBlocklistedPhones: ListBlocklistedPhones,
    private readonly addBlocklistedPhone: AddBlocklistedPhone,
    private readonly removeBlocklistedPhone: RemoveBlocklistedPhone
  ) {}

  @Get()
  @Roles(...VIEW_ROLES)
  @ApiOperation({ summary: "List every blocklisted phone number" })
  list() {
    return this.listBlocklistedPhones.execute();
  }

  @Post()
  @Roles(...ACTION_ROLES)
  @ApiOperation({ summary: "Blocklist a phone number with a reason" })
  add(@Body() dto: AddBlocklistedPhoneDto, @CurrentUser() user: AccessTokenClaims) {
    return this.addBlocklistedPhone.execute({ phone: dto.phone, reason: dto.reason, actorId: user.sub });
  }

  @Delete(":phone")
  @Roles(...ACTION_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Remove a phone number from the blocklist" })
  async remove(@Param("phone") phone: string, @CurrentUser() user: AccessTokenClaims): Promise<void> {
    await this.removeBlocklistedPhone.execute({ phone, actorId: user.sub });
  }
}
