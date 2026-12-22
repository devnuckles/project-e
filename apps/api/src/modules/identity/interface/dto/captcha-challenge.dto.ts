import { ApiProperty } from "@nestjs/swagger";

export class CaptchaChallengeResponseDto {
  @ApiProperty({ description: "Whether the auth.login_captcha flag is currently on" })
  enabled!: boolean;

  @ApiProperty({ required: false })
  challengeId?: string;

  @ApiProperty({ required: false, description: "4 digits to show the user, who re-types them" })
  digits?: string;
}
