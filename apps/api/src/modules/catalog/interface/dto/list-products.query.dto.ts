import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID } from "class-validator";

/** specs/catalog.md #10: public listing filters. */
export class ListProductsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() categoryId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fit?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() colour?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fabricComposition?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() size?: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() minPricePoisha?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() maxPricePoisha?: number;

  @ApiPropertyOptional({ enum: ["newest", "price_asc", "price_desc"] })
  @IsOptional()
  @IsIn(["newest", "price_asc", "price_desc"])
  sort?: "newest" | "price_asc" | "price_desc";

  @ApiPropertyOptional() @IsOptional() @Type(() => Boolean) @IsBoolean() inStockOnly?: boolean;

  /** specs/merchandising.md #1: the "Best sellers" home rail. */
  @ApiPropertyOptional() @IsOptional() @Type(() => Boolean) @IsBoolean() featured?: boolean;
}
