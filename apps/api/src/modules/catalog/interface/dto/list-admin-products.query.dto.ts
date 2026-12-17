import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsUUID } from "class-validator";

/** specs/catalog.md "Admin API": GET /admin/catalog/products filters. */
export class ListAdminProductsQueryDto {
  @ApiPropertyOptional({ enum: ["draft", "published", "scheduled"] })
  @IsOptional()
  @IsIn(["draft", "published", "scheduled"])
  status?: "draft" | "published" | "scheduled";

  @ApiPropertyOptional() @IsOptional() @IsUUID() categoryId?: string;
}
