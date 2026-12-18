# Spec: Coupon management
PRD reference: "Promotions and content → Coupons" (moved from R2 to R1 at the owner's request, 2026-12-18). Cross-reference: applied at checkout → `specs/checkout.md` #18.
Status: draft

## Goal (one sentence)
Let Owner/Manager create percentage or fixed-amount discount codes with a minimum order, validity window, usage limits, and product/category scope, and have checkout apply exactly one, correctly and only once per allowed use, with no race letting it be over-redeemed.

## Users and permissions
- **Owner, Manager:** full access — create, edit, deactivate coupons (matches the PRD's Promotions-and-content permission row and "Manager: ... promotions" responsibility line). No other staff role can see or manage coupons.
- **Customer (guest or signed in):** may enter a coupon code at checkout. Never sees any other coupon's existence, usage count, or rejection reason beyond their own attempt (no enumeration of valid codes).
- **AI sales agent:** per `specs/ai-agent-guardrails.md`, never invents or offers a discount — it may only mention a coupon the customer already names, and only by passing it through the same checkout contract. It cannot create or modify coupons.

## Behaviour (numbered, testable)
1. A coupon has: `code` (unique, case-insensitive, stored uppercased), `type` (`percent` | `fixed`), `value` (percent: 1-100 integer; fixed: positive poisha amount), `min_order_poisha` (nullable, no minimum when null), `max_uses_total` (nullable, unlimited when null), `max_uses_per_customer` (nullable, unlimited when null, tracked by normalized phone), `valid_from`/`valid_until` (nullable = open-ended on that side), `scope` (`all` | `category` | `product`) with `scope_ids` (empty for `all`, else category or product ids), `active` (bool, an Owner/Manager off-switch independent of the validity window).
2. Creating a coupon requires `code`, `type`, `value`; everything else defaults to "no restriction." `code` must be unique (case-insensitive) — a duplicate is rejected with a clear error, not silently overwritten.
3. Validating a coupon against a cart (used by both quote and order creation) checks, in order, and returns the *specific* reason on failure (never a generic "invalid code," so staff support can explain it and the admin UI can show it accurately): code exists and `active` → within `[valid_from, valid_until]` at the current time → cart subtotal meets `min_order_poisha` → at least one cart line matches `scope`/`scope_ids` (for `category`/`product` scope; `all` always matches) → `max_uses_total` not yet reached → this customer's phone has not reached `max_uses_per_customer`.
4. Discount computation: `percent` → `round(matching_lines_subtotal_poisha * value / 100)`; `fixed` → `min(value, matching_lines_subtotal_poisha)` (never discounts below zero or beyond the scoped lines' own subtotal). For `scope = all`, "matching lines" is the whole cart subtotal. The discount is capped so `discount_poisha` never exceeds the order's own `subtotal_poisha`.
5. `POST /checkout/quote` (specs/checkout.md) accepts an optional `coupon_code`; when present, runs #3's validation against the current cart and returns either the computed `discount_poisha` or a specific rejection reason, without applying anything yet.
6. `POST /checkout/order` (specs/checkout.md) re-runs #3's validation (the cart/coupon state may have changed since the quote) and, if still valid, atomically increments a per-coupon usage counter in the same transaction as order creation and stock reservation — a conditional `UPDATE coupons SET uses_total = uses_total + 1 WHERE id = :id AND (max_uses_total IS NULL OR uses_total < max_uses_total)`, same atomic-conditional-update precedent as stock reservation and order-status transitions, so two concurrent last-use attempts can't both succeed. If the conditional update affects zero rows (exhausted by a race), the whole order creation fails with the same "coupon no longer valid" response as any other validation failure — no partial order, no silent fall-through to full price.
7. A coupon applies to **at most one order**; there is no stacking multiple coupons on one cart. If a client sends a second `coupon_code`, the latest one replaces the earlier one in the quote (not additive).
8. Deactivating (`active = false`) or editing a coupon never retroactively changes an already-placed order's stored `discount_poisha` — orders keep the discount they were placed with.
9. Owner/Manager can list coupons (with live usage count) and see, per coupon, how many times it's been used — read-only usage count, not a full per-order redemption log in this iteration.
10. Cancelling an order that had a coupon applied does **not** refund the coupon use back to `max_uses_total`/per-customer count — once redeemed, it's spent, matching how a real one-time code works and avoiding a window where a cancel-then-reuse trick farms extra discounts.

## Data and API (tables, endpoints, events)
**`coupons`**: `id`, `code` (unique, stored uppercased), `type` (`percent` | `fixed`), `value_poisha_or_percent` (integer; interpretation depends on `type`), `min_order_poisha` (nullable), `max_uses_total` (nullable), `uses_total` (integer, default 0), `max_uses_per_customer` (nullable), `valid_from` (nullable timestamptz), `valid_until` (nullable timestamptz), `scope` (`all` | `category` | `product`), `scope_ids` (text array, empty for `all`), `active` (bool, default true), `created_by`, `created_at`, `updated_at`.

**`coupon_redemptions`** (one row per customer per successful use, backs `max_uses_per_customer` without scanning `orders`): `id`, `coupon_id`, `customer_phone` (E.164 normalized), `order_id`, `redeemed_at`. Unique is not enforced on `(coupon_id, customer_phone)` — a customer may be allowed more than one use when `max_uses_per_customer > 1`; the count of matching rows is compared against the limit instead.

**Endpoints:**
| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /admin/coupons` | List coupons with live usage count | Owner, Manager |
| `POST /admin/coupons` | Create a coupon | Owner, Manager |
| `PUT /admin/coupons/:id` | Edit a coupon (including `active` toggle) | Owner, Manager |
| (no DELETE — deactivate instead, so redemption history always resolves to a real coupon row) | | |

Checkout's own `POST /checkout/quote`/`POST /checkout/order` carry `coupon_code` per `specs/checkout.md` #18; coupon validation itself has no separate public endpoint (avoids a public "try codes until one works" oracle beyond what quote already necessarily exposes).

**Events:** `coupon.redeemed`.

## Edge cases and failure paths
- Coupon deactivated or expired between quote and order submission → order creation re-validates (#6) and rejects with the real reason; customer is told to remove the code, not shown a silently-full-price order.
- Two customers race the last remaining use of a `max_uses_total`-limited coupon → exactly one order gets the discount, per #6's atomic conditional update; the loser's order still succeeds at full price rather than failing the whole checkout (a coupon rejection on order creation drops the discount and proceeds, it does not block the order — losing a coupon race is not the same failure class as losing a stock race).
- Coupon scoped to a category that the cart's items don't match → rejected with "this code doesn't apply to the items in your cart," not a generic invalid-code message.
- Case/whitespace variations of a code (`save10 `, `SAVE10`, ` Save10`) → normalized (trim + uppercase) before lookup, so all resolve to the same coupon.
- A `fixed` coupon larger than the scoped subtotal → discount caps at the scoped subtotal, order total never goes negative or free-plus-change.

## Security notes (authorization, input, abuse)
- Coupon code validation is rate-limited per IP/phone on `checkout/quote`, same limiter as the rest of checkout (AGENTS.md: rate limits on checkout) — prevents brute-forcing valid codes.
- The rejection reason returned to the customer never reveals another customer's usage or the coupon's remaining-uses count (e.g. "limit reached" is fine; "47/50 used" is not).
- Admin coupon endpoints are Owner/Manager only, matching the PRD's Promotions-and-content row; every create/edit is audit logged (code, old/new values, actor).
- `scope_ids` are validated to be real, existing category/product ids at creation time — a typo'd id would otherwise silently make the coupon match nothing, which is a trust/support problem, not a security one, but still checked server-side.

## Acceptance criteria (checklist)
- [ ] A percent and a fixed coupon both compute the correct discount against a real cart.
- [ ] A coupon outside its validity window, below its minimum order, or scoped away from the cart's items is rejected with a specific reason.
- [ ] `max_uses_total` and `max_uses_per_customer` are both enforced, including under concurrent requests (no over-redemption).
- [ ] An order stores the `coupon_code`/`discount_poisha` it was placed with, unaffected by later coupon edits.
- [ ] Deleting is impossible; only deactivation is exposed, and a deactivated coupon still resolves correctly against past orders' stored discount.
- [ ] Owner/Manager can create, edit, and list coupons with a live usage count; no other role can.

## Test cases
1. `SAVE10` (10% off, no minimum) applied to a ৳1,000 cart → ৳100 discount.
2. `FLAT200` (fixed ৳200) applied to a ৳150 scoped subtotal → discount caps at ৳150, not ৳200.
3. Coupon with `valid_until` in the past → rejected at quote time with an expiry-specific message.
4. Coupon with `min_order_poisha` of ৳2,000 against a ৳1,500 cart → rejected with a minimum-order-specific message.
5. Coupon scoped to category X, cart contains only category Y → rejected with a scope-specific message.
6. `max_uses_total = 1`, two concurrent order-creation requests both carrying the same valid coupon and otherwise-valid carts → exactly one order has the discount; the other places successfully at full price.
7. `max_uses_per_customer = 1`, same phone tries the coupon on a second order after already redeeming it once → second attempt rejected with a per-customer-limit message.
8. Coupon deactivated by an Owner after a customer already has a quote showing the discount, before they submit the order → order creation rejects, no silent full-price order shown as if nothing happened (customer is told).
9. Code entered with mixed case and surrounding whitespace → still resolves to the same coupon.

## Out of scope
- Stacking multiple coupons on one order.
- A full per-order redemption audit screen beyond the live usage count (#9) — `coupon_redemptions` exists for correctness/limits, not yet surfaced as its own report.
- Auto-applied cart-level promotions without a code (e.g. automatic "10% off orders over ৳3,000" with no coupon entry) — this spec is code-entry coupons only.
- Abandoned-cart coupon reminders (R2, per `specs/checkout.md`'s own out-of-scope list).
