import { ApiProperty } from "@nestjs/swagger";
import { IsString, Length, Matches } from "class-validator";

// Same Bangladesh mobile format specs/checkout.md validates against.
const BD_PHONE_REGEX = /^(?:\+?880)?1[3-9]\d{8}$/;

export class RequestCustomerOtpDto {
  @ApiProperty({ example: "01712345678" })
  @IsString()
  @Matches(BD_PHONE_REGEX, { message: "Enter a valid Bangladesh mobile number." })
  phone!: string;
}

export class VerifyCustomerOtpDto {
  @ApiProperty({ example: "01712345678" })
  @IsString()
  @Matches(BD_PHONE_REGEX, { message: "Enter a valid Bangladesh mobile number." })
  phone!: string;

  @ApiProperty({ description: "6-digit OTP code sent via SMS" })
  @IsString()
  @Length(6, 6)
  code!: string;
}
