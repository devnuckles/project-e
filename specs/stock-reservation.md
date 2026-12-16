# Spec: Stock ledger and reservation mechanics
PRD reference: "Admin panel: requirements → Lots and inventory" (Per-size stock, Reservation, Adjustments); "Business rules" (Stock reservation rule, Order status flow); "Risks and open questions" (Overselling across channels); "Goals" (a size not in stock can never be sold); AGENTS.md non-negotiable rules.
Status: draft

## Goal (one sentence)
Guarantee that per-size stock is always accurate and that the last unit of any variant can never be sold to two customers at once, across website, chat and staff-created orders alike.

## Users and permissions
- **System (checkout, AI order-draft tool, manual staff orders, courier dispatch, confirmation-timeout worker):** the only writers to the ledger, always through one shared internal reservation/release/deduct function — no feature gets its own copy of this logic.
- **Manager, Owner:** may create a stock adjustment (damage, count correction, other) with a required reason; audit logged. Per the PRD permissions table, Stock adjustments = Full for Owner/Manager only, "–" for everyone else.
- **Order desk, Packer, Support, Content editor:** read-only visibility of available stock where their screens need it (e.g. pick list, order detail); no write access.
- **Customer:** never touches the ledger directly; sees only "in stock" / "sold out" per size.

## Behaviour (numbered, testable)
1. Every product variant (style + size, e.g. one SKU) has exactly one `variant_stock` row with `on_hand`, `reserved`, and a derived `available = on_hand - reserved`. The row is the fast read path; the `stock_ledger` is the append-only source of truth for every movement.
2. **State machine for a stock unit:** `Available → Reserved` (on order placement) `→ Sold` (on dispatch). `Reserved → Available` (on cancellation, confirmation-timeout expiry, or payment failure before dispatch). A unit can never move from `Sold` back to `Reserved`/`Available` except through an explicit, audited `return`/`restock` movement after a refusal or approved exchange.
3. **Reservation (concrete mechanism, proposed — confirm against the TRD's chosen database):** inside one database transaction, run a conditional update per line:
   `UPDATE variant_stock SET reserved = reserved + :qty WHERE variant_id = :id AND on_hand - reserved >= :qty;`
   The `UPDATE` itself takes a row-level lock in any MVCC relational database (e.g. PostgreSQL), so this is safe under concurrent access without a separate `SELECT ... FOR UPDATE` step. Check `rows_affected = 1`; if `0`, abort the transaction — that line is sold out. A `CHECK (on_hand - reserved >= 0)` constraint on the table is kept as defense in depth in case any code path ever bypasses the conditional update. In the same transaction, insert a `reserve` row into `stock_ledger`.
4. Multi-line orders reserve every line inside one transaction. If any line's conditional update affects 0 rows, the whole transaction rolls back (including any lines already reserved earlier in the same transaction) and the caller gets back exactly which SKU/size is sold out.
5. **Release** (cancellation by customer/staff, confirmation-timeout expiry, or payment failure): one transaction per order — `UPDATE variant_stock SET reserved = reserved - :qty ...`, insert a `release` ledger row, and move the order to `Cancelled` (or back to its pre-reservation state for an edit).
6. **Deduction** (dispatch): stock is only permanently removed when the parcel is dispatched, per the PRD rule. One transaction per order — `UPDATE variant_stock SET on_hand = on_hand - :qty, reserved = reserved - :qty ...`, insert a `sale` ledger row, order moves to `Dispatched`. Never deducted at `Confirmed` or `Packed`.
7. **Confirmation-timeout worker:** a scheduled job finds `Pending confirmation` orders older than the configured timeout (default 24 hours, adjustable in admin settings per PRD), auto-cancels them, releases their reserved stock per #5, and triggers the customer notification. The confirm action and the timeout job both only act if the order is still `Pending confirmation` at the moment they run (optimistic check on status), so a staff confirmation racing the timeout worker cannot double-process the same order.
8. **Refusal after dispatch:** the parcel returns to the shop. R1 behaviour (proposed): the returned quantity is logged as a `return` ledger movement but **not** auto-added back to `on_hand` — it requires a manual inspection/restock action by Manager or Owner, consistent with the R2 "returned parcels: scan, inspect, then restock or write off" workflow being built out later. Confirm this default with the owner before building.
9. **Adjustments:** Manager/Owner only, reason required (`damage`, `count_correction`, `other`), writes an `adjustment` ledger row and updates `on_hand` directly. The `CHECK (on_hand - reserved >= 0)` constraint means an adjustment can never drop `on_hand` below current `reserved` — the system must reject it with a clear error ("N units are reserved by open orders; cancel them first") rather than silently failing.
10. Low-stock and broken-size-run alerts are computed by reading current `available` counts; they never write to the ledger.
11. **Concurrency guarantee (the core invariant this spec exists for):** when `available = 1` for a variant and two requests attempt to reserve 1 unit at the same instant, the database serializes the two `UPDATE ... WHERE on_hand - reserved >= qty` statements on that row. Exactly one affects 1 row and commits; the other affects 0 rows and that caller is told "sold out" immediately — no oversell, no deadlock, and this holds even at `READ COMMITTED` isolation because the row lock is taken by the `UPDATE` itself, not by isolation level.
12. Every order source — website checkout, AI-agent draft, staff manual order, exchange (R2) — calls the exact same `reserveStock` / `releaseStock` / `deductStock` functions. There is no channel-specific reservation path, which is how the PRD's "one stock ledger with an atomic reservation" risk mitigation is actually delivered.

## Data and API (tables, endpoints, events)
**`product_variants`**: `id`, `product_id`, `sku`, `size`.

**`variant_stock`**: `variant_id` (PK, FK), `on_hand`, `reserved`, `updated_at`.
Constraints: `CHECK (on_hand >= 0)`, `CHECK (reserved >= 0)`, `CHECK (on_hand - reserved >= 0)`.

**`stock_ledger`** (insert-only; `UPDATE`/`DELETE` revoked at the database-grant level, not just by app convention): `id`, `variant_id`, `movement_type` (`purchase` | `reserve` | `release` | `sale` | `return` | `adjustment`), `quantity` (signed integer), `reference_type` (`order` | `lot` | `adjustment`), `reference_id`, `note`, `created_by`, `created_at`. A unique constraint on `(reference_type, reference_id, movement_type)` prevents a retried worker from double-releasing or double-deducting the same order.

**Internal functions** (service-internal, called by checkout, AI drafting, staff order entry, courier dispatch — not necessarily public REST):
- `reserveStock(orderId, lines[])` → commits or throws `SoldOutError { sku, size }`.
- `releaseStock(orderId, reason)`.
- `deductStock(orderId)`.
- `adjustStock(variantId, delta, reason, actorId)`.

**Admin API:**
| Method & path | Purpose | Access |
| --- | --- | --- |
| `GET /admin/stock/:variantId/ledger` | Paginated, immutable movement history | Owner/Manager: Full; others per their screen's View access |
| `POST /admin/stock/:variantId/adjust` | Create an adjustment | Owner/Manager only |

**Events:** `stock.reserved`, `stock.released`, `stock.deducted`, `stock.adjusted`, `stock.low`, `stock.sold_out_attempt` (fires whenever a reservation attempt affects 0 rows — tracked as the "orders sold for a size not in stock = 0" success metric proxy).

Cross-reference: order creation and the checkout UX that calls `reserveStock` → `specs/checkout.md`. Deduction is triggered by courier dispatch → `specs/courier-booking.md`.

## Edge cases and failure paths
- Staff confirms an order at the same instant the timeout worker tries to auto-cancel it → both check current order status before acting; only the one that sees `Pending confirmation` at the moment of its own update wins, the other is a safe no-op.
- Editing size/quantity before dispatch → must release the old line and reserve the new line atomically in one transaction; if the new size is unavailable, the edit is rejected and the order keeps its original (still-reserved) line.
- Manager tries to reduce `on_hand` below current `reserved` via an adjustment → blocked by the `CHECK` constraint; surfaced as a clear error, not a silent clamp.
- Exchange request (R2) needs to reserve stock for the new size → reuses `reserveStock` exactly as any other order would; no separate exchange-specific stock path.
- A variant is deactivated/deleted while it still has open reservations → deactivation must be blocked, or reservations must be resolved first; never silently orphan a `reserved` count.
- Confirmation-timeout worker crashes mid-run or is retried → the unique ledger constraint on `(reference_type, reference_id, movement_type)` makes a repeated `release` for the same order a no-op rather than a double release.
- Clock skew / worker runs late → orders are only ever released once "older than timeout," never early; a late run just means a slightly longer hold, not incorrect state.

## Security notes (authorization, input, abuse)
- Only server-side transactional code can write to `stock_ledger` or `variant_stock`; no client request ever sends `on_hand` or `reserved` directly.
- `stock_ledger` rows are immutable at the database-grant level (no application code path, and no database role used by the app, has `UPDATE`/`DELETE` on it), not merely "the UI doesn't expose it."
- Adjustments require Manager/Owner role, a reason, and produce an audit-log entry with before/after values, per AGENTS.md and the PRD's "every change to... stock... records who, what, when, before and after."
- Quantity inputs are validated as positive integers with a sane per-line maximum before they ever reach the reservation function.
- `stock.sold_out_attempt` volume is monitored; an unusual spike on one variant can indicate bot/scraper abuse of checkout rather than genuine demand.
- All reservation/release/deduct calls are logged with the triggering order id and actor (customer order, AI draft, staff, worker) for traceability.

## Acceptance criteria (checklist)
- [ ] A variant's `available` count is always `on_hand - reserved`, enforced by a database constraint, not just application logic.
- [ ] Two concurrent requests for the last unit of a variant: exactly one reservation succeeds, the other is told "sold out," with no oversold order ever created.
- [ ] Stock is reserved at order placement, released on cancellation or confirmation-timeout, and deducted only at dispatch — never at `Confirmed` or `Packed`.
- [ ] `stock_ledger` rows cannot be updated or deleted by any application code path or database role the app uses.
- [ ] A stock adjustment that would drop `on_hand` below `reserved` is rejected with a clear error.
- [ ] Every order source (website, AI agent, staff, exchange) uses the identical reservation function — verified by code reference, not duplicated logic.
- [ ] A retried release or deduct job for the same order is idempotent (no double movement).
- [ ] Low-stock and broken-size-run alerts never themselves mutate the ledger.

## Test cases
1. **Concurrency:** two simultaneous reservation attempts for the last unit of a variant (`available = 1`) → exactly one succeeds, the other receives `SoldOutError`; `available` ends at 0, never negative.
2. Reserve → cancel → variant becomes available again at the same quantity.
3. Reserve → confirmation-timeout fires → variant becomes available again; order is `Cancelled`.
4. Reserve → dispatch → `on_hand` and `reserved` both decrease by the sold quantity; ledger shows one `sale` row.
5. Multi-line order where line 2 of 2 is sold out → transaction rolls back entirely; line 1's stock is not left reserved.
6. Adjustment attempting to set `on_hand` below current `reserved` → rejected.
7. Direct `UPDATE`/`DELETE` attempt against `stock_ledger` using the app's database role → fails (permission denied), proving immutability at the grant level.
8. Retrying the same `release` (or `deduct`) call twice for one order → second call is a no-op, no double stock movement.
9. Staff confirms an order in the same second the timeout worker tries to cancel it (simulated race) → exactly one outcome happens, state is consistent afterward.
10. AI-agent-created draft order and a website order both try to reserve the same last unit → same guarantee as test 1, regardless of source.

## Out of scope
- Purchase-lot costing and landed-cost calculation.
- Returns/exchange inspection workflow UI and restock-or-write-off decision (R2) — only the ledger primitive it will call is defined here.
- Barcode label printing and phone-based stock counting (R2).
- Sell-through forecasting and margin reporting.
- Checkout UX, payment flow, and order-creation contract — see `specs/checkout.md`.
- Courier booking and dispatch workflow that triggers `deductStock` — see `specs/courier-booking.md`.
