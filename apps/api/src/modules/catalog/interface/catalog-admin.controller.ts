import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../identity/interface/guards/current-user.decorator";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import type { AccessTokenClaims } from "../../identity/domain/ports/token.service";
import { AddBlockedBrandTerm } from "../application/add-blocked-brand-term";
import { AddProductImage } from "../application/add-product-image";
import { CreateProduct } from "../application/create-product";
import { CreateSizeChart } from "../application/create-size-chart";
import { CreateVariant } from "../application/create-variant";
import { DeactivateVariant } from "../application/deactivate-variant";
import { DeleteSizeChart } from "../application/delete-size-chart";
import { GetProductForAdmin } from "../application/get-product-for-admin";
import { ListBlockedBrandTerms } from "../application/list-blocked-brand-terms";
import { ListProductsForAdmin } from "../application/list-products-for-admin";
import { PublishProduct } from "../application/publish-product";
import { RemoveBlockedBrandTerm } from "../application/remove-blocked-brand-term";
import { RemoveProductImage } from "../application/remove-product-image";
import { ReorderProductImages } from "../application/reorder-product-images";
import { SchedulePublish } from "../application/schedule-publish";
import { UnpublishProduct } from "../application/unpublish-product";
import { UpdateProduct } from "../application/update-product";
import { UpdateSizeChart } from "../application/update-size-chart";
import { UpdateVariant } from "../application/update-variant";
import { AddBlockedBrandTermDto } from "./dto/blocked-brand-term.dto";
import {
  AddProductImageDto,
  CreateProductDto,
  CreateVariantDto,
  ReorderProductImagesDto,
  SchedulePublishDto,
  UpdateProductDto,
  UpdateVariantDto,
} from "./dto/product.dto";
import { ListAdminProductsQueryDto } from "./dto/list-admin-products.query.dto";
import { CreateSizeChartDto, UpdateSizeChartDto } from "./dto/size-chart.dto";

const CONTENT_ROLES = ["owner", "manager", "content_editor"] as const;
const COMPLIANCE_ROLES = ["owner", "manager"] as const;

/** specs/catalog.md "Admin API". Every write is role-checked and audit logged (use cases do the logging). */
@ApiTags("admin-catalog")
@ApiBearerAuth()
@Controller("admin/catalog")
@UseGuards(JwtAuthGuard, RolesGuard)
export class CatalogAdminController {
  constructor(
    private readonly createProduct: CreateProduct,
    private readonly updateProduct: UpdateProduct,
    private readonly getProductForAdmin: GetProductForAdmin,
    private readonly publishProduct: PublishProduct,
    private readonly unpublishProduct: UnpublishProduct,
    private readonly schedulePublish: SchedulePublish,
    private readonly createVariant: CreateVariant,
    private readonly updateVariant: UpdateVariant,
    private readonly deactivateVariant: DeactivateVariant,
    private readonly addProductImage: AddProductImage,
    private readonly reorderProductImages: ReorderProductImages,
    private readonly removeProductImage: RemoveProductImage,
    private readonly createSizeChart: CreateSizeChart,
    private readonly updateSizeChart: UpdateSizeChart,
    private readonly deleteSizeChart: DeleteSizeChart,
    private readonly addBlockedBrandTerm: AddBlockedBrandTerm,
    private readonly removeBlockedBrandTerm: RemoveBlockedBrandTerm,
    private readonly listBlockedBrandTerms: ListBlockedBrandTerms,
    private readonly listProductsForAdmin: ListProductsForAdmin
  ) {}

  // --- Products ---

  @Get("products")
  @ApiOperation({ summary: "List products of any status, optionally filtered by status/category" })
  async listProducts(@Query() query: ListAdminProductsQueryDto) {
    return this.listProductsForAdmin.execute({ status: query.status, categoryId: query.categoryId });
  }

  @Post("products")
  @Roles(...CONTENT_ROLES)
  @ApiOperation({ summary: "Create a draft product" })
  async createProductHandler(@Body() dto: CreateProductDto) {
    return this.createProduct.execute({ ...dto, qcDate: dto.qcDate ? new Date(dto.qcDate) : undefined });
  }

  @Get("products/:id")
  @ApiOperation({ summary: "Read a product (any status) with its variants and images" })
  async getProduct(@Param("id") id: string) {
    return this.getProductForAdmin.execute(id);
  }

  @Patch("products/:id")
  @Roles(...CONTENT_ROLES)
  @ApiOperation({ summary: "Update a product" })
  async updateProductHandler(@Param("id") id: string, @Body() dto: UpdateProductDto) {
    await this.updateProduct.execute({
      productId: id,
      ...dto,
      qcDate: dto.qcDate ? new Date(dto.qcDate) : undefined,
    });
  }

  @Post("products/:id/publish")
  @Roles(...CONTENT_ROLES)
  @ApiOperation({ summary: "Publish now (runs the #3 gate checks)" })
  async publish(@Param("id") id: string, @CurrentUser() user: AccessTokenClaims) {
    await this.publishProduct.execute({ productId: id, actorId: user.sub });
  }

  @Post("products/:id/unpublish")
  @Roles(...CONTENT_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Unpublish — the escape hatch for editing a published product's slug" })
  async unpublish(@Param("id") id: string, @CurrentUser() user: AccessTokenClaims): Promise<void> {
    await this.unpublishProduct.execute({ productId: id, actorId: user.sub });
  }

  @Post("products/:id/schedule-publish")
  @Roles(...CONTENT_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Schedule an auto-publish (#4); gates are re-checked when the job runs" })
  async schedulePublishHandler(@Param("id") id: string, @Body() dto: SchedulePublishDto): Promise<void> {
    await this.schedulePublish.execute({ productId: id, scheduledPublishAt: new Date(dto.scheduledPublishAt) });
  }

  // --- Variants ---

  @Post("products/:id/variants")
  @Roles(...CONTENT_ROLES)
  @ApiOperation({ summary: "Create a variant (size + colour + SKU + price)" })
  async createVariantHandler(@Param("id") productId: string, @Body() dto: CreateVariantDto) {
    return this.createVariant.execute({ productId, ...dto });
  }

  @Patch("variants/:variantId")
  @Roles(...CONTENT_ROLES)
  @ApiOperation({ summary: "Update a variant" })
  async updateVariantHandler(@Param("variantId") variantId: string, @Body() dto: UpdateVariantDto): Promise<void> {
    await this.updateVariant.execute({ variantId, ...dto });
  }

  @Delete("variants/:variantId")
  @Roles(...CONTENT_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Deactivate a variant (specs/catalog.md #13)" })
  async deactivateVariantHandler(@Param("variantId") variantId: string): Promise<void> {
    await this.deactivateVariant.execute({ variantId });
  }

  // --- Images ---

  @Post("products/:id/images")
  @Roles(...CONTENT_ROLES)
  @ApiOperation({ summary: "Upload an image/video for a product" })
  async addImage(@Param("id") productId: string, @Body() dto: AddProductImageDto) {
    return this.addProductImage.execute({
      productId,
      media: { filename: dto.filename, mimeType: dto.mimeType, data: Buffer.from(dto.dataBase64, "base64") },
      altTextBn: dto.altTextBn,
      altTextEn: dto.altTextEn,
      isVideo: dto.isVideo,
    });
  }

  @Patch("products/:id/images/order")
  @Roles(...CONTENT_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Drag-and-drop reorder" })
  async reorderImages(@Param("id") productId: string, @Body() dto: ReorderProductImagesDto): Promise<void> {
    await this.reorderProductImages.execute({ productId, orderedImageIds: dto.orderedImageIds });
  }

  @Delete("products/:id/images/:imageId")
  @Roles(...CONTENT_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Remove an image" })
  async removeImage(@Param("id") productId: string, @Param("imageId") imageId: string): Promise<void> {
    await this.removeProductImage.execute({ productId, imageId });
  }

  // --- Size charts ---

  @Post("size-charts")
  @Roles(...CONTENT_ROLES)
  @ApiOperation({ summary: "Create a reusable size chart (specs/catalog.md #7)" })
  async createSizeChartHandler(@Body() dto: CreateSizeChartDto) {
    return this.createSizeChart.execute(dto);
  }

  @Patch("size-charts/:id")
  @Roles(...CONTENT_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Update a size chart — every linked product sees the change" })
  async updateSizeChartHandler(@Param("id") id: string, @Body() dto: UpdateSizeChartDto): Promise<void> {
    await this.updateSizeChart.execute({ sizeChartId: id, ...dto });
  }

  @Delete("size-charts/:id")
  @Roles(...CONTENT_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a size chart (blocked while a product links to it)" })
  async deleteSizeChartHandler(@Param("id") id: string): Promise<void> {
    await this.deleteSizeChart.execute({ sizeChartId: id });
  }

  // --- Blocked brand terms (#5) — Owner/Manager only ---

  @Get("blocked-terms")
  @Roles(...COMPLIANCE_ROLES)
  @ApiOperation({ summary: "List the brand-name guard's blocked terms" })
  async listBlockedTerms() {
    return this.listBlockedBrandTerms.execute();
  }

  @Post("blocked-terms")
  @Roles(...COMPLIANCE_ROLES)
  @ApiOperation({ summary: "Add a blocked brand term" })
  async addBlockedTerm(@Body() dto: AddBlockedBrandTermDto, @CurrentUser() user: AccessTokenClaims) {
    return this.addBlockedBrandTerm.execute({ term: dto.term, addedBy: user.sub });
  }

  @Delete("blocked-terms/:id")
  @Roles(...COMPLIANCE_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Remove a blocked brand term" })
  async removeBlockedTerm(@Param("id") id: string): Promise<void> {
    await this.removeBlockedBrandTerm.execute({ termId: id });
  }
}
