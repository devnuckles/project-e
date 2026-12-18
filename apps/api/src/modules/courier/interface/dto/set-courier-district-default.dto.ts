import { ApiProperty } from "@nestjs/swagger";
import { IsIn } from "class-validator";
import { COURIERS, type Courier } from "../../domain/courier.types";

/** specs/courier-booking.md #2 settings surface: PUT /admin/settings/courier-district-defaults/:district. */
export class SetCourierDistrictDefaultDto {
  @ApiProperty({ enum: COURIERS })
  @IsIn(COURIERS)
  courier!: Courier;
}
