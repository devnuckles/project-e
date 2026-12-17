import { ApiProperty } from "@nestjs/swagger";
import { IsString, Matches, MinLength } from "class-validator";

const BD_PHONE_REGEX = /^(?:\+?880)?1[3-9]\d{8}$/;

/** POST /payments/sslcommerz/init — identifies the pending order and proves ownership, same shape as the tracking lookup. */
export class PaymentInitDto {
  @ApiProperty({ example: "QE-2026-000123" })
  @IsString()
  @MinLength(1)
  orderNumber!: string;

  @ApiProperty({ example: "01712345678" })
  @IsString()
  @Matches(BD_PHONE_REGEX, { message: "Enter a valid Bangladesh mobile number." })
  phone!: string;
}
