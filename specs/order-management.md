# Spec: Admin order management (confirmation queue)
PRD reference: "Admin panel requirements → Orders" (order list, order detail, confirmation queue, risk flags); "Users and roles" permissions table (`Orders`: Full for Owner/Manager/Order desk, View for Packer/Support); Release plan R1 scope.
Status: draft

## Goal (one sentence)
Give Owner/Manager/Order desk staff a queue to see every order, open one, and confirm or cancel it with a reason — the staff-facing half of `specs/checkout.md` that spec explicitly deferred ("no admin REST surface here").

## Users and permissions
- **Owner, Manager, Order desk:** full access — list, view detail, confirm, cancel. Matches the PRD permissions table's `Orders: Full`.
- **Packer, Support:** view only — list and detail, no confirm/cancel. Matches the PRD's `Orders: View`.
- **Content editor:** no access.
- Same no-JWT-decoding precedent as every other admin screen this project has built (`specs/staff-management.md`'s `useOwnerGate`, the Catalog admin UI's role handling): the client never infers a role. A view-only staff member simply isn't shown a reason to call confirm/cancel having never needed to; if they did, the server 403s like any other role-gated write and the UI shows the same generic "you don't have permission" copy already used everywhere else (`copyForApiError`).

## Behaviour (numbered, testable)
1. `GET /admin/orders` lists orders, newest first by default, filterable by `status`, `source`, and a free-text `search` that matches order number (exact or prefix), customer phone, or customer name. Open to Owner/Manager/Order desk/Packer/Support.
2. The confirmation queue is the same list endpoint called with `status=pending_confirmation` and sorted oldest first (`sort=oldest`) — the PRD's "pending orders oldest first" is a filter/sort combination on the one list endpoint, not a separate screen or endpoint.
3. `GET /admin/orders/:id` returns full order detail: items, totals, customer name/phone, address, district/thana/zone, payment method/status, risk flags, source, `ai_draft`, status, `cancelledReason` (if cancelled), and timestamps. Same role access as #1.
4. `POST /admin/orders/:id/confirm` moves `pending_confirmation` → `confirmed`. Wraps the existing `ConfirmOrder` use case unchanged. Owner/Manager/Order desk only. A 409-shaped "already handled" outcome (order no longer `pending_confirmation` — e.g. the confirmation-timeout worker already cancelled it) is reported the same honest, non-error way `ConfirmOrder` already models it: the caller gets told it didn't confirm, not a crash.
5. `POST /admin/orders/:id/cancel` (body: `{ reason: string }`, required, non-empty) cancels an order and releases its reserved stock. Owner/Manager/Order desk only.
6. **Scope decision — cancel is allowed from `confirmed` as well as `pending_confirmation`, not `pending_confirmation` only:** `specs/checkout.md`'s status flow treats Confirmed as just as pre-fulfilment as Pending confirmation ("nothing is packed before it is confirmed" — AGENTS.md); in real operation a customer calls back minutes after an order is confirmed and staff must still be able to cancel it before it reaches the pick/pack stage this project hasn't built yet. `CancelOrder` (the application use case, previously `pending_confirmation`-only) is extended to read the order's current status and transition from whichever of `pending_confirmation`/`confirmed` it actually is, via the same conditional `UPDATE ... WHERE status = :from` optimistic-concurrency guard it already uses — not a blind write, so it still can't double-cancel or race an order the timeout worker just moved. Cancelling from any later status (`packed`/`dispatched`/`delivered`) remains a safe no-op, same as today, until a future fulfilment feature defines what cancelling after packing even means (restock? courier callback?).
7. The order list and detail screens render `source` and `ai_draft` as-is (e.g. an "AI draft" badge) — no new logic, the fields already exist on every order per `specs/checkout.md` #10/#16.
8. One-tap call: the detail screen's customer phone is a `tel:` link. No WhatsApp template message (R2, `specs/checkout.md`'s own scope note) and no in-app messaging.

## Data and API (tables, endpoints, events)
No new tables — reads the existing `orders`/`order_items` (specs/checkout.md).

**Endpoints:**
| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /admin/orders` | List/filter/search orders | Owner, Manager, Order desk, Packer, Support |
| `GET /admin/orders/:id` | Order detail | Owner, Manager, Order desk, Packer, Support |
| `POST /admin/orders/:id/confirm` | Confirm a pending order | Owner, Manager, Order desk |
| `POST /admin/orders/:id/cancel` | Cancel (pending or confirmed), reason required | Owner, Manager, Order desk |

**Query params for `GET /admin/orders`:** `status?` (one of `ordering.types.ORDER_STATUSES`), `source?`, `search?` (order number/phone/name), `sort?` (`newest` default | `oldest`).

Response shape for both list and detail reuses the existing admin-visible fields from `ordering-read-models.ts`'s `OrderResponse` plus the two fields that response deliberately omits for the *customer*-facing tracking endpoint but an admin screen needs: `id` (so the detail/confirm/cancel routes have something to address) and `cancelledReason`.

**Events:** none new — this reads existing state and calls the existing `order.placed`-adjacent `ConfirmOrder`/`CancelOrder` use cases, which already record `ordering.order_confirmed`/`ordering.order_cancelled` to the audit log with the acting staff member's id.

## Edge cases and failure paths
- Confirm or cancel called on an order that already moved on (raced by the timeout worker, or already actioned by another staff member in another tab) → reported as "didn't confirm"/"didn't cancel" per #4/#6's existing safe-no-op contract, never a 500. The admin UI reloads the order on this outcome so the screen reflects its real current status instead of looking stuck.
- Cancel called with an empty/missing reason → 400 validation error, no state change.
- `search` matching nothing → empty list, not an error (same empty-state pattern as the Catalog admin list).
- Order id that doesn't exist → 404, same `NOT_FOUND` code/copy convention as every other admin detail screen.
- A Packer/Support staff member calls confirm/cancel directly (bypassing the UI) → 403, same generic copy as any other role-gated write; never a different error shape that would hint at the permissions table.

## Security notes (authorization, input, abuse)
- Every route requires `JwtAuthGuard` + `RolesGuard`; confirm/cancel additionally require `@Roles("owner", "manager", "order_desk")`.
- `search` is parameterized (no string-concatenated SQL) — same discipline as every other admin list filter in this codebase (`pg-product.repository.ts`'s pattern).
- Cancel/confirm actions are audit-logged with the acting staff id (already true of the underlying use cases — unchanged here).
- Phone/address are not masked on this screen on purpose: `specs/checkout.md`'s own security notes say raw values are "visible only inside the admin order detail screen to roles with Orders access" — this spec is exactly that screen.

## Acceptance criteria (checklist)
- [ ] Owner/Manager/Order desk can list, filter, search, view, confirm and cancel orders.
- [ ] Packer/Support can list, filter, search and view orders but cannot confirm or cancel (403).
- [ ] Content editor gets 403 on every route here.
- [ ] Confirming a `pending_confirmation` order moves it to `confirmed`.
- [ ] Cancelling a `pending_confirmation` or `confirmed` order moves it to `cancelled`, releases its reserved stock, and requires a non-empty reason.
- [ ] Cancelling a `packed`/`dispatched`/`delivered`/already-`cancelled` order is a safe no-op, not an error.
- [ ] The confirmation queue (`status=pending_confirmation&sort=oldest`) shows the oldest unconfirmed order first.
- [ ] AI-drafted orders are visibly tagged in both the list and detail views.

## Test cases
1. List with no filters returns every order, newest first.
2. List with `status=pending_confirmation&sort=oldest` returns only pending orders, oldest first.
3. `search` by order number, by phone, and by name each return the matching order(s).
4. Confirm a `pending_confirmation` order → `confirmed`, audit-logged.
5. Confirm an already-`confirmed` order → safe no-op (`confirmed: false`), no error.
6. Cancel a `pending_confirmation` order → `cancelled`, stock released, audit-logged.
7. Cancel a `confirmed` order → `cancelled`, stock released, audit-logged (the extended behaviour from #6 above).
8. Cancel a `packed` order → safe no-op, stock untouched.
9. Cancel with an empty reason → 400, no state change.
10. Order desk confirms/cancels successfully; Packer gets 403 on the same calls; Content editor gets 403 on the list itself.
11. Detail of a non-existent order id → 404.

## Out of scope
- Edit before dispatch (change size/qty/address with a live stock re-check) — PRD-listed R1 Orders feature, deferred to its own follow-up slice; this spec is read + confirm/cancel only.
- Manual orders (staff-created phone/chat orders, `source = staff`) — reuses `specs/checkout.md`'s creation contract from a staff-facing form that doesn't exist yet.
- Bulk actions (confirm/print labels/book couriers/export) — needs the fulfilment feature (`specs/courier-booking.md`) this is explicitly sequenced before.
- WhatsApp template messaging from the queue (R2, per `specs/checkout.md`).
- A timeline of every change (PRD's "timeline of every change") — the audit log already records every transition with actor/before/after; a dedicated per-order timeline view reading it back is a small, separate follow-up once an admin audit-log read API exists.
- Pick/pack list, courier booking, labels/invoices, status sync — `specs/courier-booking.md`, a later fulfilment-phase spec.
