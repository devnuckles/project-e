import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, Min } from "class-validator";

/** specs/checkout.md #5a's new admin CRUD: PUT /admin/settings/shipping. null clears the threshold (no free-shipping rule). */
export class UpdateShippingSettingsDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  freeShippingThresholdPoisha?: number | null;
}
