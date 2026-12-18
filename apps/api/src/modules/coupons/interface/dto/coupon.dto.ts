import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
} from "class-validator";
import { COUPON_SCOPES, COUPON_TYPES } from "../../domain/coupon.types";

export class CreateCouponDto {
  @ApiProperty({ example: "SAVE10" }) @IsString() @MinLength(1) code!: string;

  @ApiProperty({ enum: COUPON_TYPES }) @IsIn(COUPON_TYPES) type!: (typeof COUPON_TYPES)[number];

  @ApiProperty({ description: "Percent: 1-100 integer. Fixed: positive poisha amount." })
  @IsInt()
  @Min(1)
  value!: number;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) minOrderPoisha?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) maxUsesTotal?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) maxUsesPerCustomer?: number;
  @ApiPropertyOptional() @IsOptional() @IsDateString() validFrom?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() validUntil?: string;
  @ApiPropertyOptional({ enum: COUPON_SCOPES }) @IsOptional() @IsIn(COUPON_SCOPES) scope?: (typeof COUPON_SCOPES)[number];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayUnique() @IsUUID("all", { each: true })
  scopeIds?: string[];
}

export class UpdateCouponDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) code?: string;
  @ApiPropertyOptional({ enum: COUPON_TYPES }) @IsOptional() @IsIn(COUPON_TYPES) type?: (typeof COUPON_TYPES)[number];
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) value?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) minOrderPoisha?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) maxUsesTotal?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) maxUsesPerCustomer?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() validFrom?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() validUntil?: string | null;
  @ApiPropertyOptional({ enum: COUPON_SCOPES }) @IsOptional() @IsIn(COUPON_SCOPES) scope?: (typeof COUPON_SCOPES)[number];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayUnique() @IsUUID("all", { each: true })
  scopeIds?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}
