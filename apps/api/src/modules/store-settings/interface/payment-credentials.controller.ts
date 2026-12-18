import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { ClearPaymentCredential } from "../application/clear-payment-credential";
import { ListPaymentCredentials } from "../application/list-payment-credentials";
import { SetPaymentCredential } from "../application/set-payment-credential";
import { SetPaymentCredentialDto } from "./dto/set-payment-credential.dto";

/**
 * specs/store-settings.md #5-11 — Owner only, matching the PRD's explicit
 * "Settings → Payments and couriers (owner only)" parenthetical, same
 * precedent as specs/feature-flags.md.
 */
@ApiTags("admin-payment-credentials")
@ApiBearerAuth()
@Controller("admin/settings/payment-credentials")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner")
export class PaymentCredentialsController {
  constructor(
    private readonly listPaymentCredentials: ListPaymentCredentials,
    private readonly setPaymentCredential: SetPaymentCredential,
    private readonly clearPaymentCredential: ClearPaymentCredential
  ) {}

  @Get()
  @ApiOperation({ summary: "List every registered credential, masked (specs/store-settings.md #6)" })
  async list() {
    return this.listPaymentCredentials.execute();
  }

  @Put(":key")
  @ApiOperation({ summary: "Set a credential's value (specs/store-settings.md #7)" })
  async set(
    @Param("key") key: string,
    @Body() dto: SetPaymentCredentialDto,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<void> {
    await this.setPaymentCredential.execute({ key, value: dto.value, actorId: user.sub });
  }

  @Delete(":key")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Clear a stored credential (specs/store-settings.md #8)" })
  async clear(@Param("key") key: string, @CurrentUser() user: AccessTokenClaims): Promise<void> {
    await this.clearPaymentCredential.execute({ key, actorId: user.sub });
  }
}
