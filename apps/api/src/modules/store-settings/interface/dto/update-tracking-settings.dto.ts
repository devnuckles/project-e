import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsOptional, IsString } from "class-validator";

export class UpdateTrackingSettingsDto {
  @ApiPropertyOptional({ example: "1234567890123456" }) @IsOptional() @IsString() metaPixelId?: string | null;
  @ApiPropertyOptional({ example: "G-XXXXXXXXXX" }) @IsOptional() @IsString() ga4MeasurementId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() trackingEnabled?: boolean;
}
