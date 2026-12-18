import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsDateString, IsInt, IsOptional, IsString, MinLength } from "class-validator";

export class CreateBannerDto {
  @ApiProperty({ description: "URL returned by the media upload (specs/merchandising.md #8 — reuses Catalog's MediaStorage port)" })
  @IsString()
  @MinLength(1)
  mediaUrl!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() altText?: string;

  @ApiProperty() @IsString() @MinLength(1) headline!: string;

  @ApiProperty({ description: "Internal path or absolute URL" })
  @IsString()
  @MinLength(1)
  linkTarget!: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
}

export class UpdateBannerDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) mediaUrl?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() altText?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) headline?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) linkTarget?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
}

/**
 * specs/merchandising.md #8. Bytes travel as base64 JSON, mirroring Catalog's
 * AddProductImageDto for the same reason (a stand-in storage adapter, not
 * real presigned-URL uploads yet).
 */
export class UploadBannerMediaDto {
  @ApiProperty() @IsString() filename!: string;
  @ApiProperty() @IsString() mimeType!: string;
  @ApiProperty({ description: "Base64-encoded file bytes" }) @IsString() dataBase64!: string;
}

export class ReorderBannersDto {
  @ApiProperty({ type: [String] })
  @IsString({ each: true })
  orderedBannerIds!: readonly string[];
}
