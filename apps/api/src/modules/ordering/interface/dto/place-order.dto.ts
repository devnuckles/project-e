import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  Min,
  ValidateNested,
} from "class-validator";
import { PAYMENT_METHODS } from "../../domain/ordering.types";

// specs/checkout.md #3 — same pattern as identity/interface/dto/customer-otp.dto.ts's
// BD_PHONE_REGEX; re-validated and normalized again in the domain layer
// (ordering/domain/phone.ts) regardless of this DTO-level check, per this
// project's "every field validated at the boundary" convention — never
// trust that the DTO layer is the only gate a request passes through.
const BD_PHONE_REGEX = /^(?:\+?880)?1[3-9]\d{8}$/;

export class PlaceOrderLineDto {
  @ApiProperty() @IsString() @MinLength(1) variantId!: string;

  @ApiProperty() @IsInt() @Min(1) quantity!: number;
}

/**
 * `source` is intentionally absent here and always set to `"website"` by
 * the controller — this DTO is only ever reachable from the public
 * checkout endpoint; a staff/AI-agent caller invokes `PlaceOrder` directly
 * in-process with its own `source`, never through this HTTP surface.
 */
export class PlaceOrderDto {
  @ApiProperty() @IsString() @MinLength(1) customerName!: string;

  @ApiProperty({ example: "01712345678" })
  @IsString()
  @Matches(BD_PHONE_REGEX, { message: "Enter a valid Bangladesh mobile number." })
  customerPhone!: string;

  @ApiProperty() @IsString() @MinLength(1) addressLine!: string;

  @ApiProperty({ example: "Dhaka" }) @IsString() @MinLength(1) district!: string;

  @ApiProperty({ example: "Dhanmondi" }) @IsString() @MinLength(1) thana!: string;

  @ApiProperty({ type: [PlaceOrderLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PlaceOrderLineDto)
  lines!: readonly PlaceOrderLineDto[];

  @ApiProperty({ enum: PAYMENT_METHODS }) @IsIn(PAYMENT_METHODS) paymentMethod!: (typeof PAYMENT_METHODS)[number];

  @ApiProperty({ description: "Must be true — mandatory terms + return-policy consent (checkout.md #13)." })
  @IsBoolean()
  consentTermsAccepted!: boolean;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() consentMarketingAccepted?: boolean;

  @ApiPropertyOptional({ example: "SAVE10", description: "specs/checkout.md #18/specs/coupons.md — re-validated and atomically consumed server-side; never trusted at face value." })
  @IsOptional()
  @IsString()
  couponCode?: string;
}
