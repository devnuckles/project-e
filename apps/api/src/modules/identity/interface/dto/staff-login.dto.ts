import { ApiPropertyOptional, ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, Length, MinLength } from "class-validator";

export class StaffLoginDto {
  @ApiProperty({ description: "Staff email or phone number", example: "owner@queensexport.com" })
  @IsString()
  @MinLength(3)
  identifier!: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ description: "Returned by POST /auth/captcha/challenge — only needed when that flag is on" })
  @IsOptional()
  @IsString()
  captchaChallengeId?: string;

  @ApiPropertyOptional({ description: "4-digit answer to the captcha challenge" })
  @IsOptional()
  @IsString()
  @Length(4, 4)
  captchaAnswer?: string;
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
