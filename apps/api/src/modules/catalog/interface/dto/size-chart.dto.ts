import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, MinLength, ValidateNested } from "class-validator";
import { Type } from "class-transformer";

export class SizeMeasurementRowDto {
  @ApiProperty() @IsString() size!: string;
  @ApiProperty() @IsInt() waistCm!: number;
  @ApiProperty() @IsInt() hipCm!: number;
  @ApiProperty() @IsInt() riseCm!: number;
  @ApiProperty() @IsInt() inseamCm!: number;
  @ApiProperty() @IsInt() thighCm!: number;
  @ApiProperty() @IsInt() lengthCm!: number;
}

export class CreateSizeChartDto {
  @ApiProperty() @IsString() @MinLength(1) name!: string;

  @ApiProperty({ type: [SizeMeasurementRowDto] })
  @ValidateNested({ each: true })
  @Type(() => SizeMeasurementRowDto)
  measurements!: readonly SizeMeasurementRowDto[];

  @ApiProperty() @IsInt() modelHeightCm!: number;
  @ApiProperty() @IsString() modelSizeWorn!: string;
}

export class UpdateSizeChartDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) name?: string;

  @ApiPropertyOptional({ type: [SizeMeasurementRowDto] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SizeMeasurementRowDto)
  measurements?: readonly SizeMeasurementRowDto[];

  @ApiPropertyOptional() @IsOptional() @IsInt() modelHeightCm?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() modelSizeWorn?: string;
}
