import { ApiPropertyOptional, ApiProperty } from "@nestjs/swagger";
import { IsBoolean, IsDateString, IsInt, IsOptional, IsString, IsUUID, MinLength } from "class-validator";

export class CreateProductDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  slug!: string;

  @ApiProperty()
  @IsUUID()
  categoryId!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() titleBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() titleEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() descriptionBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() descriptionEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fit?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fabricComposition?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() fabricWeightGsm?: number;
  @ApiPropertyOptional({ description: "specs/checkout.md #5a: per-item shippable weight in grams, used for per_kg delivery charge calculation." })
  @IsOptional()
  @IsInt()
  shippingWeightGrams?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() careNotesBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() careNotesEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() qcDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() qcStitchingNotes?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() sizeChartId?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() featured?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() metaTitleBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() metaTitleEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() metaDescriptionBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() metaDescriptionEn?: string;
}

export class UpdateProductDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) slug?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() categoryId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() titleBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() titleEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() descriptionBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() descriptionEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fit?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fabricComposition?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() fabricWeightGsm?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() shippingWeightGrams?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() careNotesBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() careNotesEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() qcDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() qcStitchingNotes?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() sizeChartId?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() featured?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() metaTitleBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() metaTitleEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() metaDescriptionBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() metaDescriptionEn?: string;
}

export class SchedulePublishDto {
  @ApiProperty({ description: "ISO timestamp to auto-publish at (specs/catalog.md #4)" })
  @IsDateString()
  scheduledPublishAt!: string;
}

export class CreateVariantDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  sku!: string;

  @ApiProperty() @IsString() size!: string;
  @ApiProperty() @IsString() colour!: string;
  @ApiProperty() @IsInt() pricePoisha!: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() compareAtPricePoisha?: number;
}

export class UpdateVariantDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) sku?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() size?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() colour?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() pricePoisha?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() compareAtPricePoisha?: number;
}

/**
 * specs/catalog.md #6. Bytes travel as base64 JSON, not multipart, so this
 * doesn't need the multer type package for what is, today, a stand-in
 * storage adapter (LoggingMediaStorage) — revisit if/when real uploads move
 * to presigned URLs direct to object storage, which would replace this body
 * shape anyway.
 */
export class AddProductImageDto {
  @ApiProperty() @IsString() filename!: string;
  @ApiProperty() @IsString() mimeType!: string;
  @ApiProperty({ description: "Base64-encoded file bytes" }) @IsString() dataBase64!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() altTextBn?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() altTextEn?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isVideo?: boolean;
}

export class ReorderProductImagesDto {
  @ApiProperty({ type: [String] })
  @IsString({ each: true })
  orderedImageIds!: readonly string[];
}
