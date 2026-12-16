import { ApiProperty } from "@nestjs/swagger";
import { IsString, Length } from "class-validator";

export class ConfirmTotpDto {
  @ApiProperty({ description: "6-digit TOTP code from the authenticator app" })
  @IsString()
  @Length(6, 6)
  code!: string;
}

export class TotpEnrollResponseDto {
  @ApiProperty({ description: "otpauth:// URI — render as a QR code, display once" })
  otpauthUri!: string;

  @ApiProperty({ type: [String], description: "10 single-use backup codes, shown once" })
  backupCodes!: string[];
}
