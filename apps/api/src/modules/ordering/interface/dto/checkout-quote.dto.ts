import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";

/** specs/checkout.md #5: POST /checkout/quote input — district/thana only, no phone (see get-checkout-quote.ts's rate-limit docblock). */
export class CheckoutQuoteDto {
  @ApiProperty({ example: "Dhaka" })
  @IsString()
  @MinLength(1)
  district!: string;

  @ApiProperty({ example: "Dhanmondi" })
  @IsString()
  @MinLength(1)
  thana!: string;
}
