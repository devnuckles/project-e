import { ApiProperty } from "@nestjs/swagger";
import { IsBoolean, IsString } from "class-validator";

/** specs/store-settings.md #14 — body may be empty (a meaningful "inactive placeholder" state, unlike a credential). */
export class SetMessageTemplateDto {
  @ApiProperty() @IsString() body!: string;
  @ApiProperty() @IsBoolean() active!: boolean;
}
