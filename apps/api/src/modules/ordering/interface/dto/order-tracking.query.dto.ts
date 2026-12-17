import { ApiProperty } from "@nestjs/swagger";
import { IsString, Matches } from "class-validator";

const BD_PHONE_REGEX = /^(?:\+?880)?1[3-9]\d{8}$/;

/** GET /orders/:order_number?phone= — phone is the ownership-check query param. */
export class OrderTrackingQueryDto {
  @ApiProperty({ example: "01712345678" })
  @IsString()
  @Matches(BD_PHONE_REGEX, { message: "Enter a valid Bangladesh mobile number." })
  phone!: string;
}
