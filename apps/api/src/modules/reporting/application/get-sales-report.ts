import { Inject, Injectable } from "@nestjs/common";
import { ValidationDomainError } from "../../shared/domain/domain-error";
import type { ReportingRepository } from "../domain/ports/reporting.repository";
import type { SalesReportGroupBy, SalesReportRow } from "../domain/reporting.types";
import { dhakaDateStringBounds, toDhakaDateString } from "./dhaka-time";
import { REPORTING_TOKENS } from "../reporting.tokens";

const DEFAULT_RANGE_DAYS = 30;

export interface GetSalesReportInput {
  readonly groupBy: SalesReportGroupBy;
  /** `YYYY-MM-DD`, Dhaka calendar date, inclusive. Defaults to 30 days before `to`. */
  readonly from?: string;
  /** `YYYY-MM-DD`, Dhaka calendar date, inclusive. Defaults to today (Dhaka). */
  readonly to?: string;
  readonly now: Date;
}

export interface SalesReport {
  readonly groupBy: SalesReportGroupBy;
  readonly from: string;
  readonly to: string;
  readonly rows: readonly SalesReportRow[];
}

/**
 * specs/dashboard-reports.md #2/#3. `from`/`to` are Dhaka calendar dates
 * (inclusive on both ends from the caller's point of view); internally
 * converted to a `[start, toExclusive)` UTC-instant range the repository
 * actually filters on, same "exclusive end" shape `dhakaDayBounds` uses.
 */
@Injectable()
export class GetSalesReport {
  constructor(@Inject(REPORTING_TOKENS.Repository) private readonly reporting: ReportingRepository) {}

  async execute(input: GetSalesReportInput): Promise<SalesReport> {
    const toDate = input.to ?? toDhakaDateString(input.now);
    const toBounds = dhakaDateStringBounds(toDate);

    const fromDate =
      input.from ?? toDhakaDateString(new Date(toBounds.start.getTime() - (DEFAULT_RANGE_DAYS - 1) * 24 * 60 * 60_000));
    const fromBounds = dhakaDateStringBounds(fromDate);

    if (fromBounds.start > toBounds.start) {
      throw new ValidationDomainError("'from' must be on or before 'to'.");
    }

    const rows = await this.reporting.getSalesReport({
      groupBy: input.groupBy,
      from: fromBounds.start,
      toExclusive: toBounds.end,
    });

    return { groupBy: input.groupBy, from: fromDate, to: toDate, rows };
  }
}
