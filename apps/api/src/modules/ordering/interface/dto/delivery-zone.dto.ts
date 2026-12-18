import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Min, MinLength } from "class-validator";
import { DELIVERY_ZONE_CHARGE_TYPES } from "../../domain/ordering.types";

/** specs/checkout.md #5a's new admin CRUD — not in checkout.md's own endpoint table as a POST (only GET/PUT are listed there) but required per this task's explicit instruction; see upsert-delivery-zone.ts's docblock. Same shape for create (POST) and edit (PUT). */
export class DeliveryZoneDto {
  @ApiProperty({ example: "Dhaka" }) @IsString() @MinLength(1) district!: string;
  @ApiProperty({ example: "Dhanmondi" }) @IsString() @MinLength(1) thana!: string;
  @ApiProperty({ example: "Dhaka Metro" }) @IsString() @MinLength(1) zoneName!: string;

  @ApiProperty({ enum: DELIVERY_ZONE_CHARGE_TYPES })
  @IsIn(DELIVERY_ZONE_CHARGE_TYPES)
  chargeType!: (typeof DELIVERY_ZONE_CHARGE_TYPES)[number];

  @ApiProperty({ description: "Flat charge used when chargeType is 'fixed'." })
  @IsInt()
  @Min(0)
  deliveryChargePoisha!: number;

  @ApiPropertyOptional({ description: "Required when chargeType is 'per_kg'." })
  @IsOptional()
  @IsInt()
  @Min(0)
  perKgBasePoisha?: number;

  @ApiPropertyOptional({ description: "Required when chargeType is 'per_kg'." })
  @IsOptional()
  @IsInt()
  @Min(0)
  perKgRatePoisha?: number;

  @ApiProperty() @IsBoolean() codEnabled!: boolean;
  @ApiProperty() @IsBoolean() advanceRequired!: boolean;
}
