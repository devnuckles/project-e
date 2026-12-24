# Spec: Customers — phone blocklist
PRD reference: "Customers" requirements ("Blocklist (R1): phone numbers with a reason; orders from them are flagged automatically"); Permissions table, "Customers and blocklist" row; `specs/checkout.md` #10/#24 (the `blocklisted_phone` risk flag).
Status: built

## Goal (one sentence)
Let Owner/Manager/Order desk maintain a list of phone numbers (with a reason) so any checkout attempt from one of them is automatically flagged for staff review, without blocking the order outright.

## Users and permissions
- **Owner, Manager, Order desk:** full access — list, add, remove.
- **Support:** view (list) only.
- **Packer, Content editor:** no access.
- This spec deliberately covers only the blocklist. The PRD's wider "Customer record" (orders, spend, addresses, notes, tags — R1 but untagged/unscoped) and "COD success score"/"Data requests" (both explicitly R2) are out of scope — see Out of scope.

## Behaviour (numbered, testable)
1. A phone number is normalized to `+8801XXXXXXXXX` (same two accepted input formats and target shape as `ordering/domain/phone.ts`) before being stored or looked up, so a lookup never misses due to local-vs-international formatting.
2. Adding a number requires a non-empty reason. Adding a number that's already on the list is rejected (`CONFLICT`) rather than creating a duplicate or silently overwriting the reason.
3. Removing a number that isn't on the list is rejected (`NOT_FOUND`). There's no "unblock history" — removal is a hard delete, matching the PRD's framing of the blocklist as a simple on/off list, not a case log.
4. Every checkout (`PlaceOrder`, specs/checkout.md #10) checks the normalized phone against the blocklist and attaches the `blocklisted_phone` risk flag if it's on the list. This never blocks the order — flags only inform staff confirmation, per checkout.md's own framing.
5. Every add/remove is audit logged (`customer.phone_blocklisted` / `customer.phone_unblocked`) per AGENTS.md's audit-log rule.

## Data and API (tables, endpoints, events)
**`blocklisted_phones`**: `id`, `phone` (unique, normalized), `reason`, `created_by` (references `staff_accounts`), `created_at`.

**Endpoints:**
| Method & path | Purpose | Access |
| --- | --- | --- |
| `GET /admin/blocklist` | List every blocklisted phone | Owner/Manager/Order desk/Support |
| `POST /admin/blocklist` | Add a phone + reason | Owner/Manager/Order desk |
| `DELETE /admin/blocklist/:phone` | Remove a phone | Owner/Manager/Order desk |

**Events:** `customer.phone_blocklisted`, `customer.phone_unblocked`.

Cross-reference: `IsPhoneBlocked` is exported from `CustomersModule` for Ordering's `CustomersBackedPhoneBlocklist` adapter (the port itself, `PhoneBlocklist`, lives in `ordering/domain/ports/`, per #4's framing that checkout only triggers the check).

## Edge cases and failure paths
- **A customer's number is blocklisted after they've already placed orders:** past orders are never retroactively flagged — the risk flag is evaluated once, at order-placement time.
- **Two staff add the same number at once:** the table's unique constraint on `phone` is the real guard; the application-level `findByPhone` pre-check is a friendlier error message, not the actual safety net.

## Security notes (authorization, input, abuse)
- Every route requires authentication; role enforcement matches the PRD's permissions table exactly (Support is GET-only, enforced with a route-level `@Roles()` override, not a client-side check).
- Phone format is validated server-side regardless of what the admin UI sends.

## Acceptance criteria (checklist)
- [x] A blocklisted phone's next checkout attempt carries the `blocklisted_phone` risk flag.
- [x] Adding a duplicate number fails with a clear error instead of creating a second row.
- [x] Removing an unlisted number fails with a clear error instead of a silent no-op.
- [x] Support can view the list but gets a 403 trying to add or remove.
- [x] Every add/remove is in the audit log.

## Test cases
1. Blocklist `01812345678`, then place an order with that phone → order carries `blocklisted_phone`.
2. Remove it, then place another order with the same phone → no `blocklisted_phone` flag.
3. Add the same number twice → second call fails with `CONFLICT`.
4. Remove a number never added → fails with `NOT_FOUND`.
5. Support role calls `POST /admin/blocklist` → 403.

## Out of scope
- Full customer record (orders, spend, addresses, notes, tags) — a future, separate piece of this same bounded context.
- COD success score, data export/delete requests — both explicitly R2 in the PRD.
