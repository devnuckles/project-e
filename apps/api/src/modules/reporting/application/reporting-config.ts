/**
 * specs/dashboard-reports.md #1: "a small configurable threshold" for low
 * stock — the spec names the concept but not a number, so (same precedent
 * as `OrderingConfig.highValueThresholdPoisha`) this is a documented
 * judgment call: 5 units per variant is a reasonable default for a
 * boutique's per-size/colour stock levels, tunable via env without a
 * redeploy of code.
 */
export interface ReportingConfig {
  readonly lowStockThreshold: number;
}
