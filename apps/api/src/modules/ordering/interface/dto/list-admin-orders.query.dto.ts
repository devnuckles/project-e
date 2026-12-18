import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString } from "class-validator";
import { ORDER_SOURCES, ORDER_STATUSES, type OrderSource, type OrderStatus } from "../../domain/ordering.types";

const SORTS = ["newest", "oldest"] as const;

/** specs/order-management.md "Data and API": GET /admin/orders filters. */
export class ListAdminOrdersQueryDto {
  @ApiPropertyOptional({ enum: ORDER_STATUSES })
  @IsOptional()
  @IsIn(ORDER_STATUSES)
  status?: OrderStatus;

  @ApiPropertyOptional({ enum: ORDER_SOURCES })
  @IsOptional()
  @IsIn(ORDER_SOURCES)
  source?: OrderSource;

  @ApiPropertyOptional({ description: "Matches order number (exact/prefix), customer phone, or customer name." })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: SORTS, default: "newest" })
  @IsOptional()
  @IsIn(SORTS)
  sort?: "newest" | "oldest";
}
