# Spec: Dashboard and reports
PRD reference: "Reports and dashboard" section — Dashboard (R1), Sales (R1). Permissions table's "Reports" row.
Status: built

## Goal
Give Owner, Manager and Order desk a read-only operational dashboard (today's orders/revenue, confirmation queue, ready-to-dispatch, COD due from couriers, low stock) and a sales report (by day, category, product, channel, with CSV export), built entirely from data that already exists in Ordering, Inventory, Courier and Catalog.

## Users and permissions
PRD permissions table, "Reports" row: Owner Full, Manager Full, Order desk View, Packer –, Support –, Content editor –. Both endpoints below are pure reads (`GET`, no mutation), so there is no "change" action for "Full" to mean beyond "View" — Owner/Manager/Order desk all get identical access, Packer/Support/Content editor get none. This mirrors `GET /admin/orders`' own precedent (`VIEW_ROLES` in `orders-admin.controller.ts`), just with Packer/Support dropped per this feature's own row.

## Behaviour
1. `GET /admin/dashboard` (`owner`/`manager`/`order_desk`) returns, as of "now":
   - `todayOrderCount` / `todayRevenuePoisha`: count and `sum(total_poisha)` of orders whose `created_at` falls within the current calendar day in Asia/Dhaka (fixed UTC+6, Bangladesh has not observed DST since 2010 — see `dhaka-time.ts`).
   - `pendingConfirmationCount`: count of orders with `status = 'pending_confirmation'` (the confirmation-queue size — same condition `GET /admin/orders?status=pending_confirmation&sort=oldest` already filters on).
   - `readyToDispatchCount`: count of orders with `status = 'packed'`.
   - `codDueFromCouriers`: `{ orderCount, amountPoisha }` — `courier_bookings` joined to `orders`, summed/counted where the order's `status = 'dispatched'` (dispatched-and-not-yet-delivered is exactly this one status value; `delivered` is a separate, mutually exclusive status in the same column, so no extra "not yet delivered" clause is needed).
   - `lowStockVariants`: every variant where `on_hand - reserved` is strictly below a configurable threshold (`REPORTING_LOW_STOCK_THRESHOLD`, default 5), each with its sku/size/colour/product title and the `available` count, ordered lowest-available-first — the actual list, not just a count, so staff can act on it.
2. `GET /admin/reports/sales?group_by=day|category|product|channel&from=YYYY-MM-DD&to=YYYY-MM-DD` (same roles) returns aggregated rows for the requested grouping over `[from, to]` inclusive, both calendar dates in Asia/Dhaka. Omitting `from`/`to` defaults to the trailing 30 days ending today (Dhaka). `channel` groups by `orders.source`. Each row is `{ key, label, orderCount, itemsSold, revenuePoisha }`.
3. `GET /admin/reports/sales?...&format=csv` — identical aggregation and filters, returned as a downloadable `text/csv` file instead of JSON, one row per group plus a header row.

## Data and API
No new tables/migrations — every value is read from `orders`, `order_items`, `product_variants`, `products`, `categories`, `variant_stock` and `courier_bookings`, all of which already exist.

New module `apps/api/src/modules/reporting/` (judgment call: this cross-cuts Ordering/Inventory/Courier/Catalog data and owns no table of its own, so a thin dedicated module reading across bounded contexts fits better than bolting it onto any one of them — same shape as how `Inventory`'s `VariantIdentityReader` already reads Catalog's `product_variants` directly for a cross-context lookup).

- `ReportingRepository` port (`domain/ports/reporting.repository.ts`): `countOrdersCreatedBetween`, `countOrdersByStatus`, `getCodDueFromCouriers`, `getLowStockVariants`, `getSalesReport` — one Postgres adapter, `PgReportingRepository`, built with the same parameterized dynamic-SQL style as `PgOrderRepository.list`.
- `GetAdminDashboard` use case composes the five repository calls (all independent reads, run with `Promise.all`) plus the pure `dhakaDayBounds(now)` helper for the "today" boundary — kept pure and unit-tested on its own (no DB) since the midnight boundary is the one subtle piece of logic here.
- `GetSalesReport` use case validates `from <= to` and delegates grouping to the repository; `buildSalesReportCsv(rows)` is a small pure function the controller also calls directly for the CSV variant, so the "compute" and "format as CSV" steps stay independently testable.
- Endpoints: `GET /admin/dashboard`, `GET /admin/reports/sales` (`?format=csv` for the file variant) — both on a new `ReportsAdminController`, both `@Roles("owner", "manager", "order_desk")` explicitly (never relying on `RolesGuard`'s "no `@Roles()` at all = any authenticated role" default).
- `ReportingModule` imports `IdentityModule` (guards) only; it does not import Ordering/Inventory/Courier/Catalog's modules since it never calls their use cases in-process, only reads their tables directly through its own repository — same precedent as Inventory's `PgVariantIdentityReader` reading Catalog's table without importing `CatalogModule`.

## Edge cases and failure paths
- No orders today → zero counts/revenue, not an error.
- `from` after `to` → 400 `VALIDATION`.
- Malformed date strings or an invalid `group_by` → 400 `VALIDATION` at the DTO boundary (`@IsDateString`/`@IsIn`).
- Empty sales-report range (no matching orders) → empty `rows: []` (JSON) or a header-only CSV file, not an error.
- A variant with `available` stock exactly equal to the threshold is **not** listed (strictly less-than, matching `variant_stock`'s own `CHECK (on_hand - reserved >= 0)` framing of "available").
- Midnight boundary: an order created at 23:59:59 Dhaka time counts for "today" until the Dhaka clock turns over to 00:00:00; one created at exactly 00:00:00 Dhaka counts for the new day — covered by `dhaka-time.test.ts` and `get-admin-dashboard.test.ts`.
- CSV values (Bangla product/category titles, commas, quotes, newlines) are quoted/escaped per RFC 4180; a label starting with `=`, `+`, `-` or `@` is prefixed with a `'` as a defensive measure against spreadsheet-formula injection, even though these labels come from staff-entered Catalog data rather than raw customer input.
- `codDueFromCouriers` and `readyToDispatchCount` will read as zero today in a fresh environment, since nothing in the current build ever transitions an order to `packed`/`dispatched` yet (per `ordering.types.ts`'s own docblock, that's a future fulfilment feature) — the query is still correct and forward-compatible with no changes needed once that feature ships; `DispatchOrder`/the courier-booking flow already write those exact status values today, so the only gap is nothing yet moves an order to `packed` in the first place.

## Security notes
- Every route carries its own explicit `@Roles("owner", "manager", "order_desk")` — omitting it would silently open the route to every authenticated role, including Packer/Support/Content editor, per `RolesGuard`'s own documented default.
- Read-only: no mutation path exists here, so (matching `GET /admin/orders`' own precedent) nothing here is audit-logged — only state-changing admin actions are.
- No new PII exposure: the dashboard/report responses carry SKUs, product titles, counts and revenue only — no customer name/phone/address, unlike the orders list.
- All SQL is parameterized (`$1`, `$2`, ...); no string-built queries anywhere, same discipline as every existing repository.
- CSV response sets `Content-Type: text/csv` and `Content-Disposition: attachment`, never executed by the browser.

## Acceptance criteria
- [ ] `GET /admin/dashboard` 200s for owner/manager/order_desk, 403s for packer/support/content_editor, 401s unauthenticated.
- [ ] Dashboard counts match a hand-computed expectation against a seeded set of orders/bookings/stock rows (unit-tested against in-memory fakes).
- [ ] Today's revenue boundary is exactly Asia/Dhaka midnight, verified with orders timestamped just either side of it in UTC.
- [ ] Low-stock list excludes a variant exactly at the threshold and includes one below it.
- [ ] `GET /admin/reports/sales` groups correctly by day/category/product/channel and rejects `from > to`.
- [ ] `?format=csv` returns `text/csv` with a header row and one data row per group, correctly escaped.
- [ ] Admin UI: `/` (dashboard) shows the five stat areas plus the low-stock list, each stat linking to a pre-filtered `/orders` (or `/products`) view; `/reports/sales` has a date range, group-by selector, table and a working "Download CSV" button; both have loading/empty/error states and appear in `DashboardNav`.
- [ ] `bun run typecheck && bun run lint && bun test && bun run build` clean in both `apps/api` and `apps/admin`.

## Test cases
1. Dashboard: zero orders today → `todayOrderCount: 0`, `todayRevenuePoisha: 0`.
2. Dashboard: one order created at 23:59:59 Dhaka time (= 17:59:59 UTC same day) counts as today; one at 00:00:00 Dhaka the next day does not.
3. Dashboard: `pendingConfirmationCount`/`readyToDispatchCount` only count their one respective status.
4. Dashboard: `codDueFromCouriers` sums only bookings whose order is `dispatched`, ignoring `delivered`/`pending_confirmation`/etc.
5. Dashboard: low-stock list excludes a variant with `available === threshold`, includes one with `available < threshold`, sorted ascending.
6. Sales report: grouping by day/category/product/channel each produce the expected `orderCount`/`itemsSold`/`revenuePoisha` against a small fixed fixture.
7. Sales report: `from > to` throws a `VALIDATION` domain error.
8. Sales report: empty range returns `rows: []`.
9. CSV: output has the correct header + one line per row, with a comma/quote-containing label correctly quoted.
10. Role gating: `order_desk` can `GET` both endpoints; `packer`/`support`/`content_editor` get 403.

## Out of scope
Profit by lot, COD refusals by district/courier, ad attribution, AI report (R2/R3). Any chart/graph library — plain tables and stat cards only. Any write path in Courier, Feature flags, Catalog or Ordering beyond the read-only queries this spec defines.
