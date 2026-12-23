# Spec: Identity — staff and customer authentication
PRD reference: "Admin panel: requirements → Access and security" (Login, Roles, Audit log, Sessions R2); "Users and roles" (role table); Permissions table; queens-export-backend-security skill's "Authentication and sessions" and "Authorization" sections; AGENTS.md non-negotiable rules (audit logging, no secrets in client, mask phone/address in logs).
Status: draft

## Goal (one sentence)
Give every staff role and every customer a standard, tokenized way to prove who they are — short-lived access tokens, rotated refresh tokens, per-role-configurable mandatory 2FA, phone OTP for customers — without ever putting a long-lived credential somewhere a script on the page can read it.

## Users and permissions
- **Every staff role (Owner, Manager, Order desk, Packer/dispatcher, Support agent, Content editor):** email or phone + password login. TOTP two-factor is always available to enroll voluntarily; whether it is **mandatory** for a given role is controlled by that role's `auth.totp_required.<role>` feature flag (specs/feature-flags.md), one flag per role, **off by default for every role**. An Owner can turn mandatory-2FA on for any role (including Owner's own) from admin Settings at any time, with no code change or redeploy. Once an account has enrolled TOTP voluntarily, it is always checked at login regardless of the flag.
- **Customer:** no password at all in R1. Checkout (per `specs/checkout.md`) needs no login. Phone-OTP login is **R2** ("Optional account"), but this spec defines the OTP primitive now since it is pure infrastructure with no UI dependency, so R2 doesn't have to redesign it.
- **AI sales agent (system user):** never authenticates as a human; it calls internal tools under its own fixed, least-privilege service identity (see `specs/ai-agent-guardrails.md`), which is out of scope for this spec's token flows.
- A role change (RBAC promotion/demotion, deactivation) forces logout of every existing session for that account — per the backend-security skill's "forced logout on role change."

## Behaviour (numbered, testable)
1. **Password storage:** staff passwords are hashed with argon2id (time cost ≥ 3, memory ≥ 64 MB, parallelism ≥ 1 — concrete parameters proposed, confirm against the TRD's chosen host's available memory before building). Plaintext passwords never reach application logs.
2. **Staff login, step 1 (password):** `POST /auth/staff/login` with identifier (email or phone) + password. On success where TOTP is not yet enabled and the account's role has `auth.totp_required.<role>` on, the response is `requires_totp_setup` (see #5), not a session. Where TOTP is already enabled, the response is `requires_totp_code`, not a session yet.
3. **Staff login, step 2 (TOTP):** `POST /auth/staff/login/totp` with the pending-login reference + 6-digit TOTP code. On success, issues an access token (JWT, 15 minute expiry, proposed) and a refresh token (opaque random value, 30 days, proposed — confirm both lifetimes before building), the refresh token set as an **httpOnly, Secure, SameSite=Lax cookie**; the access token is returned in the JSON body for the client to hold in memory only (never localStorage, per the backend-security skill).
4. **A role with its mandatory-2FA flag off and no TOTP enrolled** skips step 3 of login and receives its session directly after step 2's password check succeeds (i.e. for these accounts, "step 2" in #2/#3 collapses to immediate token issuance).
5. **TOTP enrollment:** on first login that requires it (the account's role has `auth.totp_required.<role>` on and TOTP isn't enabled yet), or on voluntary opt-in from any staff account, the server generates a TOTP secret, returns a `otpauth://` URI for a QR code (never emailed/SMS'd — displayed once, in-session, over HTTPS), and the account is not "2FA active" until the user submits one correct code back, proving the authenticator app is actually set up. Ten single-use backup codes are generated at the same time, shown once, stored hashed.
6. **Refresh:** `POST /auth/refresh` reads the refresh-token cookie, verifies it against the stored hash, **rotates it** (issues a new refresh token, invalidates the old one immediately — reuse of an already-rotated refresh token revokes the entire token family and forces re-login, which is the standard defense against stolen-refresh-token replay), and issues a new access token.
7. **Logout:** `POST /auth/logout` revokes the current refresh token (deletes/marks-used its stored hash) and clears the cookie. It does not require knowing the access token's remaining lifetime — the access token simply expires naturally within 15 minutes even if logout is skipped client-side.
8. **Forced logout on role change or deactivation:** any admin action that changes a staff member's role or active status revokes every refresh token belonging to that account immediately (not just going forward), so a demoted or deactivated user's next `/auth/refresh` call fails regardless of how recently they logged in.
9. **Login rate limiting and lockout:** failed password attempts are rate-limited per account and per IP (proposed: 5 failed attempts per account per 15 minutes, then a 15-minute lockout with exponential backoff on repeat offenses — confirm numbers before building). Failed TOTP attempts are limited separately and more strictly (proposed: 5 per 15 minutes) since a code is only 6 digits. Lockout responses are identical whether the account exists or not (no username enumeration).
10. **Customer phone OTP (primitive, used from R2's account feature):** `POST /auth/customer/otp/request` sends a 6-digit, single-use code with a 5-minute expiry to the given phone via the SMS gateway; rate-limited per phone and per IP (SMS-cost abuse). `POST /auth/customer/otp/verify` checks the code and, on success, issues the same access/refresh token pair as staff (shorter refresh lifetime proposed, e.g. 90 days, confirm before building). The response to "is this phone registered" is identical whether it is or not, until the OTP is actually verified.
11. **CSRF:** because the refresh token lives in a cookie, every state-changing request (not just `/auth/refresh`) also requires a CSRF token (double-submit cookie or a header value tied to the session) per the backend-security skill. Pure-bearer-token requests (access token in an `Authorization` header) are not CSRF-vulnerable by themselves, but the refresh cookie is, so the CSRF check applies specifically around the cookie-based refresh/logout endpoints.
12. **RBAC enforcement:** every protected route declares the roles allowed to call it; the access token carries the user's role and a token version (incremented on role change, so an access token issued before a role change is rejected even inside its own 15-minute window — closing the small gap #8's refresh-token revocation alone wouldn't cover). Authorization is checked on the server for every request; the client's UI hiding a button is never the enforcement.
13. **Audit log:** every login success/failure, TOTP enrollment, logout, role change, and account deactivation writes an audit-log row (who, what, when, before/after where applicable) that cannot be edited — reusing the same audit mechanism every other admin mutation uses, not a separate auth-only log.
14. **Session listing and remote sign-out** (PRD: R2) is out of scope for R1 but the refresh-token table's shape (one row per issued token family, with device/IP metadata) is designed now so R2 only adds a UI and a "revoke this one" action, not a schema change.
15. **Customer OTP sign-in kill switch (specs/feature-flags.md):** `POST /auth/customer/otp/request` and `POST /auth/customer/otp/verify` (#10) are both gated by the `auth.customer_otp_login` flag. When an Owner turns it off, both reject with `FEATURE_DISABLED` instead of sending/checking a code — staff login (#2–#4) is unrelated and unaffected. Defaults to on.
16. **Mandatory-2FA-per-role flags (specs/feature-flags.md):** one flag per staff role — `auth.totp_required.owner`, `.manager`, `.order_desk`, `.packer`, `.support`, `.content_editor` — each read fresh on every `POST /auth/staff/login` call (#2). All six default **off**. Flipping a role's flag on only changes the `requires_totp_setup` branch (#2, #4) for accounts of that role that haven't enrolled TOTP yet; it never logs out an already-enrolled or already-session'd account, and it never requires a redeploy or seed change.

## Data and API (tables, endpoints, events)
**`staff_accounts`**: `id`, `email`, `phone`, `password_hash` (argon2id), `role` (`owner` | `manager` | `order_desk` | `packer` | `support` | `content_editor`), `totp_secret_encrypted` (nullable until enrolled), `totp_enabled` (bool), `backup_codes_hashed` (array), `token_version` (int, incremented on role change/deactivation), `active` (bool), `created_at`.

**`refresh_tokens`**: `id`, `subject_type` (`staff` | `customer`), `subject_id`, `token_hash`, `family_id` (groups a rotation chain), `issued_at`, `expires_at`, `revoked_at` (nullable), `replaced_by` (nullable, points to the next token in the rotation chain), `user_agent`, `ip`.

**`customer_otp_codes`**: `id`, `phone`, `code_hash`, `expires_at`, `consumed_at` (nullable), `requested_ip`.

**Endpoints:**
| Method & path | Purpose | Access |
| --- | --- | --- |
| `POST /auth/staff/login` | Step 1: password check | Public, rate-limited |
| `POST /auth/staff/login/totp` | Step 2: TOTP check, issues tokens | Public (requires a valid pending-login reference from step 1), rate-limited |
| `POST /auth/staff/totp/enroll` | Generate TOTP secret + backup codes | Authenticated staff, own account only |
| `POST /auth/staff/totp/confirm` | Confirm enrollment with one valid code | Authenticated staff, own account only |
| `POST /auth/customer/otp/request` | Send OTP SMS | Public, rate-limited per phone+IP |
| `POST /auth/customer/otp/verify` | Verify OTP, issues tokens | Public, rate-limited |
| `POST /auth/refresh` | Rotate refresh token, issue new access token | Requires valid refresh-token cookie |
| `POST /auth/logout` | Revoke current refresh token | Requires valid refresh-token cookie |

**Events:** `auth.login_succeeded`, `auth.login_failed`, `auth.totp_enrolled`, `auth.refresh_reuse_detected` (stolen-token signal — see Edge cases), `auth.logged_out`, `auth.role_changed_forced_logout`.

Cross-reference: the permissions those tokens unlock are defined per-feature elsewhere (e.g. `specs/stock-reservation.md`'s adjustment endpoint is Owner/Manager only); this spec only owns proving *who* is calling, not *what* each role may do beyond the PRD's permissions table already cited above.

## Edge cases and failure paths
- **Refresh-token reuse (stolen token replayed after the legitimate client already rotated it):** detected via `replaced_by` — if a token whose `replaced_by` is already set is presented again, the entire `family_id` is revoked and the account is forced to log in again; this is logged as `auth.refresh_reuse_detected` and surfaced to the owner as a security event, not silently handled.
- **TOTP clock drift:** verification allows the standard ±1 time-step window (30s each way) to tolerate minor clock skew, not an unbounded window.
- **Lost authenticator app:** a backup code logs the user in once and immediately forces TOTP re-enrollment before any other admin action is allowed.
- **Concurrent login + password change:** changing a password revokes all existing refresh tokens for that account (same mechanism as #8), so a stolen session dies the moment the real user changes their password.
- **OTP request flood against one phone:** rate limit returns a generic "try again later" without revealing whether previous attempts succeeded or how many remain, to avoid giving an attacker a enumeration/timing signal.
- **Access token still valid after role change:** closed by the `token_version` check in #12 — not left to the 15-minute expiry alone.

## Security notes (authorization, input, abuse)
- No token of any kind is ever stored in `localStorage`/`sessionStorage`; the refresh token is httpOnly+Secure+SameSite=Lax, the access token lives only in memory on the client.
- Argon2id parameters and TOTP secret encryption key are server-side secrets, never shipped to the client, never logged.
- Every login attempt (success or failure) is rate-limited per account and per IP; responses never reveal whether an identifier exists.
- Phone numbers are masked in logs and audit entries exactly as AGENTS.md requires elsewhere.
- CSRF protection on cookie-based endpoints (`/auth/refresh`, `/auth/logout`) per #11.
- This spec's tables and flows are the single implementation used by every login surface (admin, future customer account) — no feature gets to roll its own session handling.

## Acceptance criteria (checklist)
- [ ] A staff account whose role has `auth.totp_required.<role>` on cannot complete login without a valid TOTP code (or a backup code, which then forces re-enrollment).
- [ ] Every `auth.totp_required.<role>` flag defaults to off; a freshly seeded or newly created staff account of any role can log in with just a password until an Owner turns that role's flag on.
- [ ] No access or refresh token is ever persisted in client-side storage reachable by JavaScript.
- [ ] A reused (already-rotated) refresh token revokes its entire token family and is logged as a security event.
- [ ] A role change or deactivation invalidates all of that account's existing sessions immediately, including already-issued access tokens (via `token_version`).
- [ ] Password and TOTP brute-force attempts are rate-limited and lockout responses don't reveal account existence.
- [ ] Customer OTP codes are single-use, expire in 5 minutes, and are rate-limited per phone and per IP.
- [ ] Every auth state change (login, logout, enrollment, role-forced-logout) is in the immutable audit log.

## Test cases
1. Owner logs in with correct password, `auth.totp_required.owner` is on and no TOTP enrolled yet → prompted to enroll, cannot reach a session until one valid code is confirmed.
1a. Owner logs in with correct password, `auth.totp_required.owner` left at its default (off) and no TOTP enrolled → session issued directly, no TOTP prompt.
2. Owner logs in with correct password + correct TOTP (already enrolled) → session issued, refresh cookie set httpOnly/Secure/SameSite=Lax, regardless of the current flag value.
3. Wrong TOTP code 6 times in 15 minutes → locked out on the 6th attempt regardless of correctness.
4. Refresh token used, then the *same* (now-rotated-away) token used again → family revoked, both the original client and the replayer are logged out, event recorded.
5. Manager is demoted to Order desk mid-session → their next API call with the old access token is rejected (token_version mismatch) even though it hasn't expired yet.
6. Customer requests OTP for a phone 10 times in one minute → rate-limited after the configured threshold, generic error, no account-existence leak.
7. Backup code used to log in → account is immediately flagged "must re-enroll TOTP" before any other action succeeds.
8. Password changed → all other active sessions for that account are logged out on their next refresh attempt.

## Out of scope
- Session listing / remote device sign-out UI (R2) — the `refresh_tokens` schema is ready for it, not built here.
- Custom per-staff permission overrides (R3) — this spec uses the fixed role list only.
- Customer account UI (profile, saved addresses, order history) — R2; this spec only defines the OTP/token primitive it will sit on.
- SSO or social login — not in the PRD.
- The AI agent's own service-identity/tool-auth mechanism — see `specs/ai-agent-guardrails.md`.
