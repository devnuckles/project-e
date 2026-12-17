# Spec: Staff account management
PRD reference: "Admin panel: requirements → Access and security" (Login, Roles, Audit log); "Users and roles" (role table, "Manager ... no access to ... staff management"); `specs/auth.md` (this spec is the missing other half of it — auth.md assumes staff accounts can be created, role-changed and deactivated, and that a role/status change forces logout and writes an audit entry, but never defines how an Owner actually does any of that, or how a staff member changes their own password).
Status: draft

## Goal (one sentence)
Let the Owner create, list, role-change and deactivate/reactivate staff accounts — and let any staff member change their own password — using the exact force-logout and audit-log mechanisms `specs/auth.md` already defines, without that spec's assumptions staying unimplemented.

## Users and permissions
- **Owner:** full access — create a staff account, list all staff accounts, change any account's role, deactivate/reactivate any account, force an account to re-enroll TOTP (lost phone, no backup codes left).
- **Manager and below:** no access to any endpoint in this spec. The PRD's permissions table says so explicitly for Manager ("no access to payment keys or staff management"); R1 gives this feature to Owner only, full stop — no "Manager can create order_desk accounts" carve-out, that is a judgment call for a later release if the owner asks for it.
- **Any authenticated staff member (own account only):** change their own password.
- Everyone else: no access (not even read access to the staff list).

## Behaviour (numbered, testable)
1. **Create staff account:** Owner supplies email and/or phone (at least one, matching the existing `staff_accounts_identifier_chk` constraint), a role, and a temporary password (Owner sets it directly and relays it to the new hire out of band — there is no email/SMS delivery infrastructure for staff onboarding in R1, so auto-generating and silently emailing a password is not an option here). The account is created `active`, with no TOTP enrolled — it goes through the exact same first-login enrollment flow (`requires_totp_setup`, `POST /auth/staff/totp/setup/start`/`.../confirm`) that `specs/auth.md` already built, if the role requires mandatory 2FA.
2. **List staff accounts:** returns every account's id, email, phone, role, active, totp_enabled, created_at. Never returns password_hash, totp_secret_encrypted, or backup_codes_hashed under any circumstance.
3. **Change role:** Owner changes an account's role. Per `specs/auth.md` #8/#12, this bumps `token_version`, which immediately invalidates every access token and refresh token that account currently holds — their very next request (with the old access token) or refresh attempt fails, they must log in again under the new role.
4. **Deactivate:** sets `active = false` and bumps `token_version` (belt-and-suspenders — `JwtAuthGuard` and `RefreshSession` already independently reject an inactive account, but the version bump also kills anything mid-flight that doesn't go through either re-check path). An owner cannot deactivate their own account (would lock out the only account that can undo it, in an R1 with no second Owner guaranteed to exist) — rejected with a clear error.
5. **Reactivate:** sets `active = true`. Does not restore any previous session — the account must log in fresh. Role and TOTP enrollment are untouched (reactivating is not the same as resetting 2FA).
6. **Force TOTP reset:** for an account that's lost its authenticator and has no backup codes left (or the Owner judges the account may be compromised), Owner clears `totp_secret_encrypted`/`totp_enabled`/`backup_code_hashes` and bumps `token_version`. The account's next login goes through `requires_totp_setup` again, same as a brand-new account — reusing the enrollment flow rather than inventing a second one.
7. **Self-service password change:** any authenticated staff member supplies their current password + a new one; on success, every refresh token for that account is revoked (`specs/auth.md`'s own Edge cases already describes this behaviour — "changing a password revokes all existing refresh tokens for that account" — this closes the gap that the mechanism it describes was never actually built) and `token_version` is bumped so already-issued access tokens die immediately too, matching the role-change precedent in #3 rather than leaving a 15-minute window where the old password's session is still technically live.
8. **A deactivated account cannot be "changed" in any other way** — role-change, force-TOTP-reset and password-change on an inactive account all fail with the same `not found`-shaped error as a non-existent id (no enumeration of which staff ids exist vs. are merely deactivated, matching the no-enumeration discipline the rest of Identity already follows).
9. **Audit log:** every action in this spec writes an audit-log row (who did it, what changed, before/after where meaningful — e.g. role change records the old and new role, deactivate/reactivate records the old and new active flag) via the same `AuditLogRepository` every other admin mutation already uses. Password hashes, TOTP secrets and backup codes are never written to `before`/`after`, even hashed.

## Data and API (tables, endpoints, events)
No new tables — reuses `staff_accounts` (`specs/auth.md`'s schema) as-is; every field this spec needs (`role`, `active`, `token_version`, `totp_secret_encrypted`, `totp_enabled`, `backup_code_hashes`) already exists.

**Endpoints:**
| Method & path | Purpose | Access |
| --- | --- | --- |
| `POST /admin/staff` | Create a staff account | Owner only |
| `GET /admin/staff` | List staff accounts | Owner only |
| `PATCH /admin/staff/:id/role` | Change an account's role | Owner only |
| `POST /admin/staff/:id/deactivate` | Deactivate an account | Owner only, not self |
| `POST /admin/staff/:id/reactivate` | Reactivate an account | Owner only |
| `POST /admin/staff/:id/force-totp-reset` | Clear TOTP enrollment, force re-setup next login | Owner only |
| `POST /auth/change-password` | Change the caller's own password | Any authenticated staff member, own account |

**Events:** `staff.account_created`, `staff.role_changed`, `staff.deactivated`, `staff.reactivated`, `staff.totp_reset_forced`, `auth.password_changed`.

## Edge cases and failure paths
- **Owner tries to deactivate themselves:** rejected (#4) — a clear, non-enumerating error ("cannot deactivate your own account") is fine here since the caller already knows their own id; this isn't an enumeration risk.
- **Role-changed or deactivated account has an in-flight request using its old (still-unexpired) access token:** rejected by the existing `token_version` re-check in `JwtAuthGuard` (`specs/auth.md` #12) — nothing new to build there, this spec only needs to remember to bump the version.
- **Password change with the wrong current password:** fails with the same `InvalidCredentialsError` shape login already uses (401, no detail on which part was wrong) — not a new error type.
- **Two Owners change the same account's role at once:** last write wins on `role`/`token_version` (an `UPDATE ... SET token_version = token_version + 1` style increment, not read-modify-write on a stale in-app value) — no lost-update on the version bump itself, even if the final role is whichever request's `UPDATE` committed last.
- **Creating an account with an email/phone that already exists:** fails with the existing unique-constraint-backed conflict (`citext` email, unique phone) — same pattern Catalog/Ordering already use for their own unique fields.

## Security notes (authorization, input, abuse)
- Every endpoint in this spec is Owner-only except self-service password change (own account only) — enforced server-side via the existing `RolesGuard`/`@Roles()` pattern, never left to the admin UI hiding a button.
- Temporary passwords set at account-creation time are subject to the same minimum-length/strength rule as any other password (reuse whatever `specs/auth.md` already validates, if anything is codified there — otherwise a minimum length is proposed here: 12 characters, confirm before building) and are never logged or written to the audit log in plaintext or hashed form.
- `GET /admin/staff` never returns `password_hash`, `totp_secret_encrypted`, or `backup_code_hashes` — not even to the Owner.
- This spec does not add a "forgot password" / email-based self-reset flow — there's no outbound email/SMS infrastructure for staff in R1; a locked-out staff member needs the Owner to act (deactivate+reactivate doesn't help here — there is no Owner-driven "set someone else's password" endpoint by design, since that would mean the Owner routinely knows other staff's live passwords; the actual recovery path for "forgot my password" is out of scope for R1 and should be confirmed with the owner before launch).

## Acceptance criteria (checklist)
- [ ] Only Owner-role accounts can call any endpoint in this spec except self-service password change.
- [ ] A role change or deactivate/reactivate bumps `token_version` and is immediately effective on the account's next request, not just its next login.
- [ ] An Owner cannot deactivate their own account.
- [ ] `GET /admin/staff` never exposes any secret field.
- [ ] Self-service password change revokes all of that account's existing sessions (matching `specs/auth.md`'s Edge cases, now actually implemented) and requires the correct current password.
- [ ] Every mutation in this spec writes an audit-log entry with no secret material in `before`/`after`.
- [ ] Acting on a deactivated account (role-change, force-TOTP-reset, password-change) fails the same way as acting on a nonexistent id.

## Test cases
1. Owner creates a staff account with role `order_desk` and a temporary password → account exists, inactive sessions (none yet), first login goes through normal password step.
2. Owner changes a logged-in `order_desk` account to `manager` → that account's very next authenticated request (old access token) is rejected; next login requires TOTP enrollment (mandatory-2FA role) exactly like a brand-new owner/manager account.
3. Owner deactivates an account with a currently-valid refresh token → that account's next `/auth/refresh` fails.
4. Owner attempts to deactivate their own account → rejected, account remains active.
5. Staff member changes their own password with the correct current password → all of their other active sessions (if any, e.g. another device) fail on next refresh; the device that made the change can keep going only because it immediately receives a fresh session, not because the old one survived.
6. Staff member changes their password with the wrong current password → rejected, no session is affected.
7. Owner force-resets TOTP for an account that lost its phone → that account's next login returns `requires_totp_setup`, identical to a never-enrolled account.
8. Non-owner staff member calls any Owner-only endpoint → rejected (403), including attempting to list staff or change another account's role.
9. Create-staff-account with an email that's already in use → rejected with a conflict, no account created.

## Out of scope
- Custom per-staff permission overrides (R3) — fixed role list only, per `specs/auth.md`.
- Manager (or any non-Owner role) getting any staff-management access — R1 gives this to Owner alone; revisit only if the owner explicitly asks.
- "Forgot password" / self-service account recovery without Owner involvement — no email/SMS delivery infra for staff in R1.
- Session listing / remote device sign-out (R2, per `specs/auth.md`'s own out-of-scope) — unaffected by this spec.
- Admin UI screens themselves — this spec defines the API only; the admin screens that call it are a separate, immediately-following build.
