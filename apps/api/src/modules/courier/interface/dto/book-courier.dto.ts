import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional } from "class-validator";
import { COURIERS, type Courier } from "../../domain/courier.types";

/** specs/courier-booking.md #2: staff may override the district default courier for a specific order before booking. */
export class BookCourierDto {
  @ApiPropertyOptional({ enum: COURIERS })
  @IsOptional()
  @IsIn(COURIERS)
  courier?: Courier;
}
