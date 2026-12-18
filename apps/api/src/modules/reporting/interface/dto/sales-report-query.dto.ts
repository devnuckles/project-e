import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsIn, IsOptional } from "class-validator";
import { SALES_REPORT_GROUP_BYS, type SalesReportGroupBy } from "../../domain/reporting.types";

const FORMATS = ["json", "csv"] as const;

/** specs/dashboard-reports.md #2/#3: GET /admin/reports/sales query. */
export class SalesReportQueryDto {
  @ApiProperty({ enum: SALES_REPORT_GROUP_BYS })
  @IsIn(SALES_REPORT_GROUP_BYS)
  group_by!: SalesReportGroupBy;

  @ApiPropertyOptional({ description: "Dhaka calendar date, YYYY-MM-DD, inclusive. Defaults to 30 days before 'to'." })
  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @ApiPropertyOptional({ description: "Dhaka calendar date, YYYY-MM-DD, inclusive. Defaults to today (Dhaka)." })
  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;

  @ApiPropertyOptional({ enum: FORMATS, default: "json" })
  @IsOptional()
  @IsIn(FORMATS)
  format?: "json" | "csv";
}
