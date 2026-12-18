import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsInt, IsOptional, IsString, Min, MinLength, ValidateNested } from "class-validator";

export class CheckoutQuoteLineDto {
  @ApiProperty() @IsString() @MinLength(1) variantId!: string;

  @ApiProperty() @IsInt() @Min(1) quantity!: number;
}

/**
 * specs/checkout.md #5/#5a/#18: `POST /checkout/quote` input — district/
 * thana plus the cart's own lines (so the subtotal/weight needed for the
 * dynamic delivery charge and coupon validation are computed server-side,
 * never trusted from the client) and an optional coupon code. `phone` is
 * optional (see get-checkout-quote.ts's docblock on why) — no per-phone
 * rate limiter key exists at this step either way (unchanged from before
 * this task).
 */
export class CheckoutQuoteDto {
  @ApiProperty({ example: "Dhaka" })
  @IsString()
  @MinLength(1)
  district!: string;

  @ApiProperty({ example: "Dhanmondi" })
  @IsString()
  @MinLength(1)
  thana!: string;

  @ApiProperty({ type: [CheckoutQuoteLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CheckoutQuoteLineDto)
  lines!: readonly CheckoutQuoteLineDto[];

  @ApiPropertyOptional({ example: "SAVE10" }) @IsOptional() @IsString() couponCode?: string;

  @ApiPropertyOptional({ description: "Only used for the coupon's per-customer-limit check, see validate-coupon.ts." })
  @IsOptional()
  @IsString()
  phone?: string;
}
