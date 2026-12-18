import { Controller, Get, Query, Res, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { JwtAuthGuard } from "../../identity/interface/guards/jwt-auth.guard";
import { Roles } from "../../identity/interface/guards/roles.decorator";
import { RolesGuard } from "../../identity/interface/guards/roles.guard";
import { GetAdminDashboard } from "../application/get-admin-dashboard";
import { GetSalesReport } from "../application/get-sales-report";
import { buildSalesReportCsv } from "../application/sales-report-csv";
import { SalesReportQueryDto } from "./dto/sales-report-query.dto";

/**
 * specs/dashboard-reports.md. PRD permissions table's "Reports" row: Owner
 * Full, Manager Full, Order desk View, Packer/Support/Content editor none —
 * since both routes here are pure reads, Full and View both just mean "can
 * see it", so all three roles share one allowlist. Every route carries its
 * own explicit `@Roles(...)` — `RolesGuard` treats a route with none at all
 * as open to any authenticated role (see that guard's own docblock), so
 * omitting it here would silently widen access to Packer/Support/Content
 * editor, who the PRD table excludes.
 */
const REPORT_ROLES = ["owner", "manager", "order_desk"] as const;

@ApiTags("admin-reporting")
@ApiBearerAuth()
@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsAdminController {
  constructor(
    private readonly getAdminDashboard: GetAdminDashboard,
    private readonly getSalesReport: GetSalesReport
  ) {}

  @Get("dashboard")
  @Roles(...REPORT_ROLES)
  @ApiOperation({
    summary:
      "Today's orders/revenue, confirmation queue, ready-to-dispatch, COD due from couriers and low stock (#1)",
  })
  async dashboard() {
    return this.getAdminDashboard.execute({ now: new Date() });
  }

  @Get("reports/sales")
  @Roles(...REPORT_ROLES)
  @ApiOperation({
    summary: "Sales aggregated by day/category/product/channel over a date range (#2); ?format=csv for a download (#3)",
  })
  async sales(@Query() query: SalesReportQueryDto, @Res() res: Response) {
    const report = await this.getSalesReport.execute({
      groupBy: query.group_by,
      from: query.from,
      to: query.to,
      now: new Date(),
    });

    if (query.format === "csv") {
      const csv = buildSalesReportCsv(report.rows);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="sales-${report.groupBy}-${report.from}-to-${report.to}.csv"`
      );
      res.send(csv);
      return;
    }

    res.json(report);
  }
}
