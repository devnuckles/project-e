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

export class StartTotpSetupDto {
  @ApiProperty({ description: "pendingLoginToken returned by POST /auth/staff/login with status requires_totp_setup" })
  @IsString()
  pendingLoginToken!: string;
}

export class CompleteTotpSetupDto {
  @ApiProperty({ description: "pendingLoginToken returned by POST /auth/staff/login with status requires_totp_setup" })
  @IsString()
  pendingLoginToken!: string;

  @ApiProperty({ description: "6-digit TOTP code from the authenticator app, proving enrollment" })
  @IsString()
  @Length(6, 6)
  code!: string;
}

export class TotpSetupCompletedResponseDto {
  @ApiProperty({ description: "JWT access token — hold in memory only, never localStorage" })
  accessToken!: string;

  @ApiProperty({ description: "Always false here — first-time enrollment never sets this flag" })
  mustReenrollTotp!: boolean;
}
