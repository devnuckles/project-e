# Spec: Guest checkout (cart → one-page checkout → order placed)
PRD reference: "Customer web app: requirements → Cart and checkout" (R1 items); "Business rules" (Order status flow, Stock reservation, Confirmation, Delivery charge, Advance delivery charge, Prepaid orders, Money, Order numbers); "Integrations" (Payment gateway, SMS gateway, Address data); "Users and roles"; Release plan R1 scope.
Status: draft

## Goal (one sentence)
Let a guest on a phone go from cart to a placed order — COD or SSLCommerz online payment — in about two minutes, with Bangladesh-specific validation, fraud/duplicate guards, and a confirmation the customer trusts, without ever overselling stock or losing money to a forged payment.

## Users and permissions
- **Customer (guest, no account):** can use the public checkout endpoints. No login, no password. Cannot view or edit any other customer's order.
- **AI sales agent (system user):** may create an order through the same creation contract as this spec, tagged `source = ai_agent` and `ai_draft = true`. The agent's own behavioural rules live in `specs/ai-agent-guardrails.md`; it never takes card/wallet details and never sets its own price.
- **Staff (Order desk, Manager, Owner):** view/confirm orders created here in the admin confirmation queue (per the PRD permissions table: Orders = Full for Owner/Manager/Order desk, View for Packer/Support). Checkout creation itself is not a staff-facing flow except for "manual orders" (staff phone/chat orders), which reuse this same contract with `source = staff`.
- No role may bypass stock reservation, consent capture, or payment verification described below.

## Behaviour (numbered, testable)
1. The cart shows each line (product, size, quantity, unit price in ৳) with editable quantity/size, and blocks picking a size that is not in stock (mirrors the product page rule).
2. Checkout is a single page: order summary, name, phone, full address with district and thana picked from a searchable, maintained address list (PRD: Address data integration), payment method, and consent checkboxes. A sticky "Place order" button is present on mobile.
3. Phone validation: must match a Bangladeshi mobile number — accept `01[3-9]XXXXXXXX` (11 digits) or `+8801[3-9]XXXXXXXX`; normalize to `+8801XXXXXXXXX` before storing. Reject anything else with an inline error; do not submit the form.
4. District/thana must be chosen from the maintained list (not free text), so the value maps cleanly to a delivery zone and to each courier's zone names (see `specs/courier-booking.md`).
5. `POST /checkout/quote` (or equivalent live calculation) returns the delivery charge and COD availability for the chosen district/zone, computed server-side from admin delivery-zone settings, and is re-shown before the order is placed — identical to the number shown earlier on the product page.
5a. **Dynamic delivery charge (added 2026-12-18 at the owner's request):** each delivery zone has a `charge_type` of `fixed`, `free`, or `per_kg`. `fixed` charges `delivery_charge_poisha` flat. `free` always charges 0. `per_kg` charges `per_kg_base_poisha` for the first kg of the order's total shippable weight (sum of each line's `shipping_weight_grams` × quantity, falling back to a configured default per item when a variant has no weight set) plus `per_kg_rate_poisha` for each additional kg, rounded up (e.g. 1.2kg over the first kg rounds up to 2 extra kg-units). Independent of zone type, a store-wide `free_shipping_threshold_poisha` setting (nullable; null = no threshold) overrides any zone's computed charge to 0 once the cart subtotal (before delivery) meets or exceeds it. `POST /checkout/quote` and the order-creation response both show the zone's resolved charge type and the final charge, never a raw zone `charge_type` the customer has to interpret themselves ("Free delivery", "৳70 delivery", etc., computed server-side — never a client-side guess). Zones and the global threshold are Owner/Manager-editable in Settings (new admin CRUD; none existed before this change).
6. **Advance delivery charge (outside Dhaka):** if the admin has flagged the customer's zone as requiring an advance, the customer must pay the delivery charge online (via SSLCommerz) before the order can be placed; this is disclosed on the checkout page before the customer reaches the pay step, not after. COD-only zones with this flag active cannot complete checkout without the advance payment succeeding.
7. **Duplicate-order detection:** if the same normalized phone number places an order containing the same set of SKU+size+quantity lines within 30 minutes of a prior order, the new order is created (not blocked) and flagged `risk = duplicate_order` for the confirmation queue to review, per PRD's "flag" language (not "reject").
8. **Idempotent submission:** the client sends an `Idempotency-Key` header (generated once per checkout attempt, reused on retry/timeout). The server treats a repeated key as the same request and returns the original order rather than creating a second one. This is distinct from #7 — it protects against double taps and network retries, not against a genuinely separate duplicate order.
9. On submit, the server attempts to reserve stock for every line in one transaction per `specs/stock-reservation.md`. If any line can no longer be reserved, no order is created; the response lists which size is sold out so the UI can show "sold out" plus similar in-stock items.
10. On successful reservation, the server creates the order: unique sequential order number `QE-YYYY-NNNNNN`, status `Pending confirmation`, source tag (`website`, `messenger`, `whatsapp`, `instagram`, `ai_agent`, or `staff`), and the risk flags evaluated at creation time (duplicate order, blocklisted phone, incomplete address, first-time high-value order outside Dhaka — blocklist lookup itself is owned by the future Customers feature; checkout only triggers the check and attaches the flag).
11. Payment handling:
    - **COD:** order is placed immediately as `Pending confirmation`, `payment_status = unpaid`, full amount due on delivery.
    - **Online (full prepay):** customer is redirected to SSLCommerz; on return, the server verifies the payment server-side via SSLCommerz's validation API (never trusts the browser redirect) before setting `payment_status = paid` and placing the order as `Pending confirmation`.
    - **Advance + COD (outside-Dhaka rule, #6):** the delivery-charge portion is paid online and server-verified the same way; the order is placed as `Pending confirmation`, `payment_status = advance_paid`, remainder due on delivery.
12. After placement, the customer sees a confirmation page: order number, items, total, delivery estimate, policy link, and the message "We will confirm on WhatsApp or by phone." An SMS confirmation is sent (R1; WhatsApp templates are R2).
13. Consent: a checkbox for terms + return policy is required to submit (blocks "Place order" until checked). Marketing-message and data-use consent is a separate, optional, revocable checkbox; each consent is stored with its own timestamp and source.
14. Rate limits apply per IP and per phone number on the checkout-submit endpoint (anti-abuse, per AGENTS.md non-negotiables).
15. Confirmation timeout, cancellation, and stock release are owned by `specs/stock-reservation.md`; this spec only triggers reservation at order creation and does not redefine ledger mechanics.
16. AI-drafted orders use this exact contract (#9–#11) with `ai_draft = true`; they still perform a real stock reservation (so the promise made in chat is honestly held) and appear in the admin confirmation queue tagged "AI draft" with a link to the chat for staff to approve, per the PRD's AI order-drafts rule.
17. **Guest checkout kill switch (specs/feature-flags.md):** `POST /checkout/order` normally accepts an anonymous (guest) order. The `checkout.guest_checkout` flag, when turned off by an Owner, requires the request to carry a valid customer access token (`subjectType: "customer"`, from `specs/auth.md` #10's phone-OTP login) — an anonymous request is rejected with `FEATURE_DISABLED` instead of placing an order. Defaults to on; today's behaviour is unchanged until an Owner turns it off.
18. **Coupons (moved to R1, see `specs/coupons.md`):** the quote/order contract accepts an optional `coupon_code`. `POST /checkout/quote` validates it (exists, active, within validity window, min-order met, scope matches the cart, usage limits not exhausted for this phone) and returns the computed discount alongside the delivery charge, or a clear rejection reason (never a silent no-op). `POST /checkout/order` re-validates and atomically consumes one use of the coupon in the same transaction as stock reservation and order creation — a coupon can never be over-redeemed by a race the same way stock can't be oversold. An order stores the applied `coupon_code` (nullable) and `discount_poisha` (0 when none). Discount is subtracted from `subtotal_poisha` before delivery charge is added to reach `total_poisha`; it never discounts the delivery charge itself. One coupon per order, no stacking.

## Data and API (tables, endpoints, events)
**Money note:** PRD requires one whole-taka (৳) price per item on every channel for *display*. Internally all monetary fields are stored as integers in poisha (৳1 = 100 poisha) per AGENTS.md, converted to whole-taka strings only at render time.

**`orders`** (key fields): `id`, `order_number` (unique, sequential `QE-YYYY-NNNNNN`), `status`, `source`, `idempotency_key` (unique), `ai_draft` (bool), `customer_name`, `customer_phone` (E.164 normalized), `address_line`, `district`, `thana`, `delivery_zone`, `delivery_charge_poisha`, `coupon_code` (nullable), `discount_poisha` (default 0), `subtotal_poisha`, `total_poisha`, `payment_method` (`cod` | `online` | `advance_cod`), `payment_status` (`unpaid` | `advance_paid` | `paid` | `failed`), `advance_paid_poisha`, `consent_terms_at`, `consent_marketing_at` (nullable), `risk_flags` (array), `created_at`.

**`order_items`**: `id`, `order_id`, `variant_id`, `sku`, `size`, `quantity`, `unit_price_poisha`, `line_total_poisha`.

**`delivery_zones`** gains: `charge_type` (`fixed` | `free` | `per_kg`, default `fixed`), `per_kg_base_poisha` (nullable, used when `per_kg`), `per_kg_rate_poisha` (nullable, used when `per_kg`). New table **`shipping_settings`** (single row): `free_shipping_threshold_poisha` (nullable). New admin CRUD for both (none existed before this change): `GET/PUT /admin/settings/delivery-zones[/:id]`, `GET/PUT /admin/settings/shipping` — Owner/Manager, same gate as `specs/courier-booking.md`'s district-defaults screen. `products` gains `shipping_weight_grams` (nullable; falls back to the courier module's configured default item weight when null, per `specs/courier-booking.md`).

**Endpoints:**
| Method & path | Purpose | Auth |
| --- | --- | --- |
| `POST /checkout/quote` | Compute delivery charge (per #5a), COD availability, advance-required flag, and coupon discount (per #18) for a district/zone + cart + optional coupon code | Public, rate-limited |
| `POST /checkout/order` | Create order (requires `Idempotency-Key` header) | Public, rate-limited |
| `GET /orders/:order_number?phone=` | Confirmation/tracking lookup, phone must match (ownership check) | Public, rate-limited |
| `POST /payments/sslcommerz/init` | Start a payment session for online/advance payment | Public, tied to a pending order |
| `POST /payments/sslcommerz/ipn` | Server-side payment validation callback | Signed/verified webhook |

**Events:** `order.placed`, `order.payment_confirmed`, `order.payment_failed`, `order.duplicate_flagged`.

Cross-reference: stock reservation mechanics → `specs/stock-reservation.md`. Courier booking after confirmation → `specs/courier-booking.md`. AI-agent order-drafting rules → `specs/ai-agent-guardrails.md`.

## Edge cases and failure paths
- Double submit / back-button resubmit → deduped by idempotency key (#8), returns the existing order.
- Price or stock changes between page load and submit → server always recomputes price and stock at submit time; client-sent prices are never trusted.
- Last-unit race during checkout → handled by the atomic reservation in `specs/stock-reservation.md`; loser gets a clean "sold out" response, no partial order.
- Online payment succeeds at SSLCommerz but the IPN callback is delayed or lost → order remains `payment_status = unpaid`/pending until a reconciliation job polls SSLCommerz's validation API, or the confirmation-timeout job (see stock-reservation spec) releases stock if no payment confirmation arrives within the window.
- Customer abandons the SSLCommerz redirect (closes tab) → order sits `Pending confirmation`/`unpaid` and is released by the standard confirmation-timeout job; no special-cased abandonment logic in R1.
- District/thana not in the maintained list, or a zone with COD disabled → checkout blocks with a clear message rather than silently accepting an unsupported address.
- Forged/replayed SSLCommerz callback → rejected; payment is only trusted after the server's own validation-API call confirms order id, amount, and currency match.
- AI-originated draft where the customer vanishes mid-conversation before confirming the address → draft order still reserves stock (honest promise) but sits `Pending confirmation`/AI-draft in the queue like any other unconfirmed order, subject to the same timeout release.

## Security notes (authorization, input, abuse)
- Public endpoints, but every field is validated at the boundary (zod or equivalent); phone format, district/thana membership, quantities (positive integers, capped per line) are all enforced server-side regardless of client-side checks.
- Rate limiting per IP and per phone on `checkout/order` and `checkout/quote` (AGENTS.md: rate limits on checkout).
- Idempotency key required on order creation to prevent duplicate charges/orders from retries.
- SSLCommerz payments are confirmed only via the server-side validation API; browser redirect result is never sufficient (queens-export-backend-security skill).
- Blocklist/risk evaluation happens server-side only; the client never learns whether a phone number is blocked (avoids phone-number enumeration).
- Phone and address are masked in logs; raw values are visible only inside the admin order detail screen to roles with Orders access.
- No card or wallet data ever reaches our server — it is entered on SSLCommerz's hosted page.
- Consent timestamps and sources are retained to support Bangladesh's Personal Data Protection Ordinance 2025 (voluntary, specific, informed, withdrawable consent).
- Stock reservation is atomic and transactional (see `specs/stock-reservation.md`) — this spec never reserves stock outside that mechanism.

## Acceptance criteria (checklist)
- [ ] Guest can complete checkout with no account and no password.
- [ ] Invalid Bangladeshi phone numbers are rejected before submission.
- [ ] District/thana is chosen only from the maintained list; delivery charge and COD availability match admin settings exactly.
- [ ] Orders outside a zone flagged "advance required" cannot be placed without a server-verified advance payment.
- [ ] Same phone + same items within 30 minutes creates the order but flags it `duplicate_order` in the confirmation queue.
- [ ] Repeated submission with the same idempotency key never creates a second order.
- [ ] An order is never created unless stock was actually reserved for every line.
- [ ] COD, full online payment, and advance+COD all produce the correct `payment_status` and order state.
- [ ] Confirmation page/SMS shows order number, items, total, delivery estimate, and policy link.
- [ ] Terms+return-policy consent is mandatory; marketing consent is optional and stored separately with timestamp.
- [ ] AI-agent-created drafts use the identical contract and appear in the confirmation queue tagged "AI draft."
- [ ] All money fields are stored as integer poisha end-to-end.

## Test cases
1. Valid COD checkout with a Dhaka address → order placed, `Pending confirmation`, `unpaid`.
2. Valid online-payment checkout with a server-verified SSLCommerz callback → `Pending confirmation`, `paid`.
3. Outside-Dhaka address in an advance-required zone, advance payment succeeds → order placed with `advance_paid`.
4. Outside-Dhaka address in an advance-required zone, advance payment fails/cancelled → order not placed.
5. Invalid phone formats (`0171234567` [10 digits], `017123456789` [12 digits], non-numeric) all rejected client- and server-side.
6. Same phone orders the same SKU/size/qty twice within 30 minutes → both orders exist, second flagged `duplicate_order`.
7. Same checkout request retried with the same idempotency key (simulated network timeout) → only one order exists.
8. Two simultaneous checkouts both try to buy the last unit of a size → exactly one order is created; the other receives a sold-out response (cross-reference stock-reservation concurrency test).
9. Forged SSLCommerz success callback with a tampered amount → rejected, order stays `unpaid`.
10. District not in the maintained list is submitted via a crafted request → rejected with a validation error, no order created.
11. AI-agent draft order creation reserves stock and appears in the confirmation queue tagged "AI draft" with a chat link.

## Out of scope
- Phone-OTP accounts, saved addresses, wishlist (R2).
- One-tap confirm/cancel link for the customer (R2).
- Abandoned-cart reminders (R2). Coupons are now in scope — see `specs/coupons.md`.
- Stock ledger/reservation mechanics in depth — see `specs/stock-reservation.md`.
- Courier booking after confirmation — see `specs/courier-booking.md`.
- AI agent's internal reasoning, tool scoping, and escalation rules — see `specs/ai-agent-guardrails.md`.
- Automatic courier status sync (R2) and tracking-page live updates beyond what's described here.
