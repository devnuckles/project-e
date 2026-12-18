import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ArrayNotEmpty, ArrayUnique, IsArray, IsIn, IsOptional, IsString } from "class-validator";
import { COURIERS, type Courier } from "../../domain/courier.types";

/** specs/courier-booking.md #5: POST /admin/orders/bulk/courier/book {order_ids[]}. */
export class BulkBookCourierDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  order_ids!: string[];

  @ApiPropertyOptional({ enum: COURIERS })
  @IsOptional()
  @IsIn(COURIERS)
  courier?: Courier;
}
