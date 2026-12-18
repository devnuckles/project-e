import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString } from "class-validator";

/** specs/order-management.md #5/"Edge cases": reason is required, non-empty. */
export class CancelOrderDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  reason!: string;
}
