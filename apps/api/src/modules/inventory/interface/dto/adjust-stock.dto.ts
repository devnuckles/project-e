import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsInt, IsOptional, IsString, NotEquals } from "class-validator";
import { ADJUSTMENT_REASONS, type AdjustmentReason } from "../../domain/inventory.types";

/** specs/stock-reservation.md #9: reason required, delta is the signed change to on_hand. */
export class AdjustStockDto {
  @ApiProperty({ description: "Signed change to apply to on_hand" })
  @IsInt()
  @NotEquals(0)
  delta!: number;

  @ApiProperty({ enum: ADJUSTMENT_REASONS })
  @IsIn(ADJUSTMENT_REASONS)
  reason!: AdjustmentReason;

  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}
