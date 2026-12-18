import { ApiProperty } from "@nestjs/swagger";
import { IsString } from "class-validator";

/** specs/store-settings.md #7 — blank is rejected by the use case, not here, so the 400 carries a clear message. */
export class SetPaymentCredentialDto {
  @ApiProperty() @IsString() value!: string;
}
