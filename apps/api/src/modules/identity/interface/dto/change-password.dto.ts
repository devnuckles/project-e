import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";
import { MIN_PASSWORD_LENGTH } from "./staff-management.dto";

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  currentPassword!: string;

  @ApiProperty()
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  newPassword!: string;
}
