import { Body, Controller, Get, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { GetStoreSettings } from "../application/get-store-settings";
import { UpdateStoreSettings } from "../application/update-store-settings";
import { UploadStoreLogo } from "../application/upload-store-logo";
import { UpdateStoreSettingsDto } from "./dto/update-store-settings.dto";
import { UploadStoreLogoDto } from "./dto/upload-store-logo.dto";

/** specs/store-settings.md #1 — Owner/Manager, no specific PRD permission row overrides the general pattern. */
@ApiTags("admin-store-settings")
@ApiBearerAuth()
@Controller("admin/settings/store")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("owner", "manager")
export class StoreSettingsController {
  constructor(
    private readonly getStoreSettings: GetStoreSettings,
    private readonly updateStoreSettings: UpdateStoreSettings,
    private readonly uploadStoreLogo: UploadStoreLogo
  ) {}

  @Get()
  @ApiOperation({ summary: "Read store/legal facts (specs/store-settings.md #1)" })
  async get() {
    return this.getStoreSettings.execute();
  }

  @Patch()
  @ApiOperation({ summary: "Partially update store/legal facts (specs/store-settings.md #2)" })
  async update(@Body() dto: UpdateStoreSettingsDto, @CurrentUser() user: AccessTokenClaims) {
    return this.updateStoreSettings.execute({ patch: dto, actorId: user.sub });
  }

  @Post("logo")
  @ApiOperation({ summary: "Upload/replace the store logo (specs/store-settings.md #3)" })
  async uploadLogo(@Body() dto: UploadStoreLogoDto, @CurrentUser() user: AccessTokenClaims) {
    return this.uploadStoreLogo.execute({
      media: { filename: dto.filename, mimeType: dto.mimeType, data: Buffer.from(dto.dataBase64, "base64") },
      actorId: user.sub,
    });
  }
}
