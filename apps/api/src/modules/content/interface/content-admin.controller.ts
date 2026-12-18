import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { CreateBanner } from "../application/create-banner";
import { DeleteBanner } from "../application/delete-banner";
import { ListBannersForAdmin } from "../application/list-banners-for-admin";
import { ReorderBanners } from "../application/reorder-banners";
import { UpdateBanner } from "../application/update-banner";
import { UploadBannerMedia } from "../application/upload-banner-media";
import { CreateBannerDto, ReorderBannersDto, UpdateBannerDto, UploadBannerMediaDto } from "./dto/banner.dto";

const CONTENT_ROLES = ["owner", "manager", "content_editor"] as const;

/** specs/merchandising.md #9-#10: every write role-checked and audit logged (use cases do the logging). */
@ApiTags("admin-content")
@ApiBearerAuth()
@Controller("admin/content/banners")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...CONTENT_ROLES)
export class ContentAdminController {
  constructor(
    private readonly createBanner: CreateBanner,
    private readonly updateBanner: UpdateBanner,
    private readonly deleteBanner: DeleteBanner,
    private readonly reorderBanners: ReorderBanners,
    private readonly listBannersForAdmin: ListBannersForAdmin,
    private readonly uploadBannerMedia: UploadBannerMedia
  ) {}

  @Post("upload")
  @ApiOperation({ summary: "Upload banner media (specs/merchandising.md #8 — Catalog's MediaStorage stand-in)" })
  async upload(@Body() dto: UploadBannerMediaDto) {
    return this.uploadBannerMedia.execute({
      filename: dto.filename,
      mimeType: dto.mimeType,
      data: Buffer.from(dto.dataBase64, "base64"),
    });
  }

  @Get()
  @ApiOperation({ summary: "List every banner, any schedule state, ordered by sort_order" })
  async list() {
    return this.listBannersForAdmin.execute();
  }

  @Post()
  @ApiOperation({ summary: "Create a banner" })
  async create(@Body() dto: CreateBannerDto, @CurrentUser() user: AccessTokenClaims) {
    return this.createBanner.execute({
      ...dto,
      startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
      endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
      actorId: user.sub,
    });
  }

  @Patch("order")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Drag-and-drop reorder" })
  async reorder(@Body() dto: ReorderBannersDto, @CurrentUser() user: AccessTokenClaims): Promise<void> {
    await this.reorderBanners.execute({ orderedBannerIds: dto.orderedBannerIds, actorId: user.sub });
  }

  @Patch(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Update a banner, including its schedule" })
  async update(
    @Param("id") id: string,
    @Body() dto: UpdateBannerDto,
    @CurrentUser() user: AccessTokenClaims
  ): Promise<void> {
    await this.updateBanner.execute({
      bannerId: id,
      ...dto,
      startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
      endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
      actorId: user.sub,
    });
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a banner" })
  async remove(@Param("id") id: string, @CurrentUser() user: AccessTokenClaims): Promise<void> {
    await this.deleteBanner.execute({ bannerId: id, actorId: user.sub });
  }
}
