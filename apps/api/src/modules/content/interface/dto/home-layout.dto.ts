import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsBoolean, IsString, MinLength, ValidateNested } from "class-validator";

export class HomeLayoutSectionDto {
  @ApiProperty() @IsString() @MinLength(1) key!: string;
  @ApiProperty() @IsBoolean() enabled!: boolean;
}

/** specs/home-layout.md #3: the whole ordered array every time, never a partial patch. */
export class UpdateHomeLayoutDto {
  @ApiProperty({ type: [HomeLayoutSectionDto] })
  @ValidateNested({ each: true })
  @Type(() => HomeLayoutSectionDto)
  sections!: readonly HomeLayoutSectionDto[];
}
