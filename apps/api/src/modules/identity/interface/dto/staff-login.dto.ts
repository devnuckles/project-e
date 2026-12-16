import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";

export class StaffLoginDto {
  @ApiProperty({ description: "Staff email or phone number", example: "owner@queensexport.com" })
  @IsString()
  @MinLength(3)
  identifier!: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  password!: string;
}

export class StaffLoginTotpDto {
  @ApiProperty({ description: "pendingLoginToken returned by POST /auth/staff/login" })
  @IsString()
  pendingLoginToken!: string;

  @ApiProperty({ description: "6-digit TOTP code, or a 10-digit backup code" })
  @IsString()
  @MinLength(6)
  code!: string;
}
