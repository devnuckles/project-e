# Spec: Courier booking (Pathao / Steadfast)
PRD reference: "Admin panel: requirements → Fulfilment and couriers"; "Integrations" (Pathao Courier Merchant API, Steadfast Courier API, Courier status handling); "Non-functional requirements" (Availability — courier API down → queue/retry); "Business rules → Order status flow"; "Users and roles" and the Permissions table (Courier booking and labels row).
Status: confirmed for build — see "Judgment calls locked in for this build" below for how the items originally marked "confirm before building" were resolved without real Pathao/Steadfast sandbox access.

## Judgment calls locked in for this build
Pathao's and Steadfast's actual request/response field names live behind each provider's merchant developer portal, which this project has no credentials for yet (identical situation to `specs/checkout.md`'s SSLCommerz integration). Rather than block the whole feature on that, this build follows the same precedent `UnverifiedPaymentGateway`/`LoggingSmsGateway`/`LoggingMediaStorage` already set: a clean internal `CourierGateway` port, one adapter class per courier, and a **stand-in adapter per courier** (`LoggingPathaoGateway`, `LoggingSteadfastGateway`) wired in until real credentials exist. Swapping a stand-in for a real HTTP client later is a one-line change in `courier-booking.module.ts`, same as the others.
- **#4 status mapping:** a successful booking moves the order straight to `Dispatched`. Decided, not just proposed — this matches the PRD's own ordering (book → dispatched-with-consignment-number) and nothing else in the spec contradicts it.
- **#5 Pathao bulk semantics:** unconfirmed against Pathao's real API, so both couriers use the same interim approach: bulk booking loops single-order calls (concurrency-limited) and aggregates a per-order result array, exactly like Steadfast's own documented bulk contract. If Pathao later turns out to have a true bulk endpoint, that's a swap inside `PathaoGateway` alone — the use-case layer (`BookCourier`/`BulkBookCourier`) doesn't change.
- **#7 retry/backoff:** the proposed schedule (1m, 5m, 15m, 1h, then "needs manual retry") is adopted as specced. Following `ConfirmationTimeoutWorker`'s own established precedent (specs/stock-reservation.md #7), this ships as a plain injectable `RetryFailedCourierBookings` use case with an `execute(now)` method — **not** wired to `@nestjs/schedule`, a cron, or any other trigger. A human decides how it's actually scheduled later.
- **#10 webhook signing:** Steadfast's bearer-token-on-callback-URL check is built and tested as specced. Pathao's signing scheme is unconfirmed, so its webhook handler is built defensively: it never trusts the payload for anything beyond "go refresh this consignment" (per #9, already true of every webhook regardless of signing) and logs every inbound call for later tightening once Pathao's real scheme is confirmed.
- **Labels/invoices (#11):** generated with `pdfkit` (pure JS, no native build step, already a common choice for this exact use case) — a new, small, boring dependency, not a new piece of infrastructure.
- **Feature-flag kill switches (new, specs/feature-flags.md):** `courier.pathao_enabled` and `courier.steadfast_enabled` are registered, both defaulting to on. `BookCourier` checks the flag for whichever courier would be used (the order's override or the district default) before calling that courier's gateway; a disabled courier rejects with `FEATURE_DISABLED` instead of attempting the call, so an Owner can take a misbehaving courier integration out of service instantly without a redeploy or touching `courier_district_defaults`. This is the feature-flags system's first use for exactly the purpose named when it was built.

## Goal (one sentence)
Book a confirmed, packed order with Pathao or Steadfast using the right default courier for its district, store the consignment number reliably, and let staff refresh the real status on demand — without ever trusting an unverified courier notification as fact.

## Users and permissions
Per the PRD permissions table, "Courier booking and labels": Owner — Full, Manager — Full, Order desk — View, Packer — Full, Support/Content editor — none.
- **Packer/dispatcher, Manager, Owner:** can book single or bulk, override the default courier per order, refresh status, generate labels/invoices.
- **Order desk:** can view booking status and consignment number on an order, cannot book or rebook.
- Courier API credentials are stored under Settings → Payments and couriers, Owner-only, per the PRD; the booking service uses stored organization-level credentials, not per-staff keys.

## Behaviour (numbered, testable)
1. Courier booking is only possible for an order that has reached `Packed` (which itself requires `Confirmed` first — nothing is packed before it is confirmed, per the PRD's order-status rule). Booking a `Pending confirmation` or `Confirmed`-but-not-`Packed` order is rejected.
2. The default courier for an order is looked up from the admin's per-district default-courier setting (Settings → Payments and couriers). Staff may override the courier for a specific order before booking.
3. **Single booking:** staff triggers "Book courier" on an order. The system sends the courier API the recipient name, phone, full address, district/thana (mapped to that courier's own zone names), the COD amount to collect (order total minus any advance already paid, per `specs/checkout.md`), item description/weight, and store pickup details.
4. On a successful booking response, the system stores the consignment id / tracking code, courier name, and booked-at timestamp, and moves the order to `Dispatched` — the PRD lists booking after packing and before the tracking page's "dispatched (with courier and consignment number)" state, so a successful booking is the dispatch event (see "Judgment calls locked in for this build").
5. **Bulk booking:** staff selects multiple `Packed` orders and books them together.
   - Steadfast supports up to 500 parcels per bulk call; the system submits the batch and processes the **per-order result array independently** — a bulk call can succeed overall while individual orders inside it fail, per the PRD's explicit warning.
   - Pathao's bulk semantics are not detailed in the PRD; per "Judgment calls locked in for this build" above, Pathao uses the same loop-single-calls-with-a-concurrency-limit approach as Steadfast.
   - Each order's outcome is independent: success → store consignment + move to `Dispatched`; failure → order stays `Packed` with the courier's error message visible, retriable individually. Bulk booking is never all-or-nothing.
6. **Idempotent booking:** an order can only be booked once while it holds an active booking. A unique constraint on `order_id` in the booking record prevents a double-click or a retried request from creating two consignments for the same order. An explicit "rebook" action (after voiding/cancelling the prior booking) is a separate, deliberate staff action, not an automatic retry path.
7. **Retry/backoff when the courier API is down:** a failed booking call (timeout or 5xx) is queued for automatic retry at 1 minute, 5 minutes, 15 minutes, then 1 hour; after 4 attempts it stops auto-retrying and is flagged "needs manual retry" on the order and the dashboard, matching the PRD's non-functional requirement that "if a courier API is down, bookings queue and retry."
8. **Manual status refresh (R1 — this is the only status-sync mechanism in scope here; automatic webhook-driven sync is R2 and explicitly out of scope, see below):** staff click "Refresh status" on an order; the system calls the courier's tracking-by-consignment endpoint synchronously and updates the stored status, timestamp, and order timeline with the result. There is no scheduled polling in R1.
9. **Webhooks are a hint, never a fact (PRD: "a courier notification is treated as a hint, and the app confirms the real status by asking the courier's tracking endpoint"):** if a courier sends a status webhook in R1, the system does not use it to directly change order state. It logs the event, dedupes it (see Data and API), and surfaces a dashboard notification such as "Steadfast reports status X for order QE-2026-000123 — refresh to confirm." The order's displayed/stored status changes only through #8's explicit tracking-endpoint confirmation.
10. **Webhook signature/trust:** Steadfast webhooks carry a bearer token on the callback URL, checked with a constant-time comparison. The PRD notes some courier developer kits report that couriers do not sign payloads at all — in that case the webhook is treated as even lower trust (IP-allowlist the callback where the courier supports it; never let an unsigned or unverifiable webhook touch order status directly — it can only ever trigger #9's "hint, go confirm" flow).
11. Labels (4×6 inch) and an A4 invoice/packing slip with Bangla text are generated from the brand's print files, available per-order or in bulk after a successful booking.
12. The COD amount sent to the courier is always `order.total_poisha - order.advance_paid_poisha`, computed server-side from the order record, never entered freehand by staff.

## Data and API (tables, endpoints, events)
**`courier_bookings`**: `id`, `order_id` (unique), `courier` (`pathao` | `steadfast`), `consignment_id`, `tracking_code`, `status`, `status_checked_at`, `cod_amount_poisha`, `booked_by`, `booked_at`, `last_error`, `retry_count`.

**`courier_webhook_events`**: `id`, `courier`, `event_id_or_hash` (dedupe key), `consignment_id`, `payload`, `received_at`, `processed` (bool).

**`courier_district_defaults`**: `district`, `courier` — admin setting.

**Endpoints:**
| Method & path | Purpose | Access |
| --- | --- | --- |
| `POST /admin/orders/:id/courier/book` `{courier?: override}` | Book a single order | Packer/Manager/Owner |
| `POST /admin/orders/bulk/courier/book` `{order_ids[]}` | Bulk book; returns `{order_id, success, consignment_id \| error}[]` | Packer/Manager/Owner |
| `POST /admin/orders/:id/courier/refresh` | Call the tracking endpoint, store and return the latest status | Packer/Manager/Owner/Order desk (view only — refresh may be read-triggering but does not change the underlying permission to book) |
| `GET /admin/orders/:id/courier/label` | 4×6 label PDF | Packer/Manager/Owner |
| `POST /webhooks/pathao` | Signature/token-verified inbound hint | Courier (signed/verified) |
| `POST /webhooks/steadfast` | Bearer-token-verified inbound hint | Courier (signed/verified) |

**Events:** `courier.booking_requested`, `courier.booking_succeeded`, `courier.booking_failed`, `courier.status_refreshed`, `courier.webhook_received` (hint only, never a state-changing event by itself), `courier.retry_exhausted`.

Cross-reference: booking requires `Confirmed`/`Packed` status and, on success, triggers `deductStock` as defined in `specs/stock-reservation.md`. COD amount and delivery address originate from `specs/checkout.md`'s order record.

## Edge cases and failure paths
- Courier API unreachable at booking time → queued with retry/backoff (#7); order stays `Packed` with a visible "booking pending" flag; staff are notified via the dashboard.
- Bulk booking where some orders fail → failures are shown per-order with the courier's error text; successful ones proceed normally; nothing is rolled back for the whole batch.
- Duplicate webhook delivery (courier's own retry) → deduped via the unique `event_id_or_hash`; processed only once (as a hint).
- Webhook references an unknown `consignment_id` → logged and ignored; repeated occurrences raise a monitoring alert (possible misconfiguration or spoofing attempt).
- Tracking endpoint itself is down during a manual refresh → the order keeps its last known status plus an error message; a failed refresh never overwrites good data with null/unknown.
- Order is cancelled or its address is edited after booking but before courier pickup → R1 does not auto-cancel with the courier; this requires a manual call to the courier and is flagged for staff — automating courier-side cancellation is out of scope for R1.
- Two staff click "Book" on the same order at the same moment → the unique constraint on `order_id` in `courier_bookings` lets only one booking succeed; the second gets a `409 already booked`.
- District has no configured default courier → bulk booking cannot proceed automatically for that order; it's held out for manual courier selection rather than silently picking one.
- Pathao and Steadfast have different required fields/response shapes → handled via one `CourierGateway` adapter per courier; until real credentials exist both run as logging stand-ins (see "Judgment calls locked in for this build"), with exact field mappings finalized against each developer portal when real sandbox access is available.

## Security notes (authorization, input, abuse)
- Webhook signatures/tokens are verified before any payload content is trusted; verification failures are logged and the request rejected. Where a courier is known not to sign payloads, an IP allowlist is used if available, and the payload is still only ever treated as a "go check the tracking endpoint" hint — never a direct status write (defense in depth against the PRD's own documented caveat that some kits report no signing).
- Courier API credentials are Owner-only secrets (per the Settings permissions row), never exposed to the client or written to logs.
- Booking/rebooking/label endpoints enforce the RBAC table above on every call, including an ownership check that the order belongs to this merchant account (not just "any authenticated staff").
- Every booking, rebooking, manual status override, and bulk-booking batch is audit logged with who, what, when, before/after status.
- Webhook endpoints are rate-limited and payload-size-limited to reduce abuse surface.
- Raw webhook payloads and courier API request/response bodies containing customer PII (phone, address) are retained only as needed for debugging and are access-restricted the same way other customer PII is; they are not written to general application logs (per AGENTS.md: mask phone and address in logs).

## Acceptance criteria (checklist)
- [ ] Booking is only possible for orders at `Packed` (which itself required `Confirmed` first).
- [ ] A successful single booking stores consignment id/tracking code and moves the order to `Dispatched`.
- [ ] Bulk booking reports success/failure per order; one failure never blocks or rolls back the others.
- [ ] A courier API outage results in queued, backed-off retries, not a silent failure or a lost booking request.
- [ ] A booking can never be created twice for the same order (idempotent, enforced by a unique constraint).
- [ ] An inbound webhook never changes order status directly — it only ever produces a "refresh to confirm" hint.
- [ ] Webhook signature/token verification is enforced and tested against a forged request.
- [ ] Manual status refresh calls the courier's tracking endpoint and updates the stored status and timeline.
- [ ] COD amount sent to the courier always equals `order.total_poisha - order.advance_paid_poisha`, computed server-side.
- [ ] Labels and invoices generate correctly per-order and in bulk after booking.

## Test cases
1. Single successful booking via Pathao → consignment stored, order `Dispatched`.
2. Single successful booking via Steadfast → consignment stored, order `Dispatched`.
3. Bulk booking of 3 orders where 1 fails at the courier → 2 succeed and move to `Dispatched`, 1 stays `Packed` with a visible error.
4. Simulated courier API downtime → booking is queued, retried per the backoff schedule, and succeeds once the API recovers.
5. Retry budget exhausted (simulated persistent downtime) → order is flagged "needs manual retry," no infinite retry loop.
6. Manual "Refresh status" call updates the order's stored status and timeline from the courier's tracking endpoint.
7. A received webhook (valid signature) never changes order status by itself — it only creates a dashboard hint.
8. A forged/unsigned webhook is rejected (or, where the courier is known not to sign, is still blocked from any direct status write).
9. A duplicate webhook delivery is deduped and processed only once.
10. Two simultaneous "Book" clicks on the same order → exactly one booking is created, the second receives `409 already booked`.
11. District with no configured default courier → bulk booking for that order requires manual courier selection rather than silently defaulting.

## Out of scope
- Automatic, webhook-driven status sync as the system of record (R2) — R1 is manual refresh only, as stated above.
- Failed-delivery queue and re-attempt workflow (R2).
- COD cash reconciliation against courier statements (R2).
- Returned-parcel scanning, inspection, and restock-or-write-off decision (R2) — triggers into `specs/stock-reservation.md`'s `return` movement are noted there, not detailed here.
- Live courier price-calculation API usage for the customer-facing delivery charge (R1's delivery charge comes from admin zone settings per `specs/checkout.md`, not a live courier quote); revisiting this is a future option, not a committed scope item.
- Courier merchant-account provisioning / onboarding UI beyond storing the resulting API keys.
