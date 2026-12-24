import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";

export class AddBlocklistedPhoneDto {
  @ApiProperty({ example: "01812345678" }) @IsString() @MinLength(1) phone!: string;
  @ApiProperty({ example: "Refused 3 COD parcels in a row" }) @IsString() @MinLength(1) reason!: string;
}
