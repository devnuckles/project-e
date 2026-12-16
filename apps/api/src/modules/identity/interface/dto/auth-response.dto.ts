import { ApiProperty } from "@nestjs/swagger";

export class SessionIssuedResponseDto {
  @ApiProperty({ description: "JWT access token — hold in memory only, never localStorage" })
  accessToken!: string;
}

export class StaffLoginStepOneResponseDto {
  @ApiProperty({ enum: ["requires_totp_setup", "requires_totp_code", "session_issued"] })
  status!: "requires_totp_setup" | "requires_totp_code" | "session_issued";

  @ApiProperty({ required: false })
  pendingLoginToken?: string;

  @ApiProperty({ required: false })
  accessToken?: string;
}
