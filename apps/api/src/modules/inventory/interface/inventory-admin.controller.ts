import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { AdjustStock } from "../application/adjust-stock";
import { GetVariantLedger } from "../application/get-variant-ledger";
import { AdjustStockDto } from "./dto/adjust-stock.dto";
import { LedgerQueryDto } from "./dto/ledger-query.dto";

const COMPLIANCE_ROLES = ["owner", "manager"] as const;

/**
 * specs/stock-reservation.md "Admin API". The ledger read has no @Roles —
 * per the spec's access table, Owner/Manager get Full access and every
 * other staff role gets View access "per their screen's needs" (order
 * desk/packer/support can all legitimately need a variant's movement
 * history on a pick list or order-detail screen); only the write
 * (adjust) is Owner/Manager-only, per the PRD permissions table ("Stock
 * adjustments = Full for Owner/Manager only, '–' for everyone else").
 *
 * `reserveStock`/`releaseStock`/`deductStock` are deliberately not exposed
 * here: the spec's "Internal functions" are called in-process by other
 * bounded contexts (checkout, AI drafting, staff order entry, courier
 * dispatch — none of which exist yet), not over REST. See
 * inventory.module.ts's `exports` for how a future consumer module would
 * reach them.
 */
@ApiTags("admin-inventory")
@ApiBearerAuth()
@Controller("admin/stock")
@UseGuards(JwtAuthGuard, RolesGuard)
export class InventoryAdminController {
  constructor(
    private readonly adjustStock: AdjustStock,
    private readonly getVariantLedger: GetVariantLedger
  ) {}

  @Get(":variantId/ledger")
  @ApiOperation({ summary: "Paginated, immutable movement history for a variant" })
  async ledger(@Param("variantId") variantId: string, @Query() query: LedgerQueryDto) {
    return this.getVariantLedger.execute({ variantId, page: query.page, pageSize: query.pageSize });
  }

  @Post(":variantId/adjust")
  @Roles(...COMPLIANCE_ROLES)
  @ApiOperation({ summary: "Stock adjustment: damage, count correction, or other (Owner/Manager only)" })
  async adjust(
    @Param("variantId") variantId: string,
    @Body() dto: AdjustStockDto,
    @CurrentUser() user: AccessTokenClaims
  ) {
    const stock = await this.adjustStock.execute({
      variantId,
      delta: dto.delta,
      reason: dto.reason,
      note: dto.note,
      actorId: user.sub,
    });
    return { variantId: stock.variantId, onHand: stock.onHand, reserved: stock.reserved, available: stock.available };
  }
}
