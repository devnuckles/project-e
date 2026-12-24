# Spec: AI sales agent — Messaging context, shared inbox and admin console (R1)
PRD reference: "AI sales agent: requirements and guardrails" → "Admin console for the agent" (Shared inbox, Suggest mode, Settings, Test chat — all R1); "Website chat" under Storefront; `docs/TRD.md`'s "AI sales agent: build and cost design" section.
Status: draft — **build deferred by the owner until shortly before the marketing launch; do not start implementation from this spec without the owner's go-ahead** (see `docs/TRD.md`).

This spec defines the system around the agent: conversations, the shared inbox, settings, test chat, and the website chat widget. It does not redefine what the agent may say or do — that contract is `specs/ai-agent-guardrails.md`, unchanged here. Where the two overlap, guardrails wins.

## Goal (one sentence)
Give staff one inbox for every channel's chats, a place to configure the agent's behaviour and cost limits, a safe sandbox to try a change before it goes live, and a website chat bubble customers can use today even before any AI drafting is switched on.

## Users and permissions
- **Owner, Manager, Support:** full access — inbox, settings, test chat (PRD permissions table, "AI console" row).
- **Order desk:** view only on the inbox and any AI-drafted order it creates; no settings/test-chat access.
- **Packer, Content editor:** no access.
- **Customer:** uses the website chat widget (no auth required — same anonymous-session model as the cart) or an existing Messenger conversation with the Page.
- **AI sales agent (system actor):** per `specs/ai-agent-guardrails.md`'s Users section — unchanged here.

## Behaviour (numbered, testable)
1. Every inbound message, on any channel, creates or appends to a `Conversation` keyed by `(channel, external_thread_id)` — a Messenger PSID, or a generated id stored in the website visitor's session for the chat bubble.
2. **Shared inbox** lists every open conversation across all channels, newest activity first, with channel icon, customer name/phone if known, a snippet of the last message, and tags (`handover`, `ai_draft_pending`, `window_closing`, custom staff tags). Filter by channel, status (open/handed-over/closed), and assignee.
3. A conversation has exactly one of these states at a time: `ai_active` (agent may draft/send per its settings), `handed_over` (a human owns it — triggered per `specs/ai-agent-guardrails.md` #6, or a staff member clicking "Take over"), `closed`.
4. **Take over / hand back:** any permitted staff member can take over an `ai_active` conversation (moves it to `handed_over`, assigns to them) or hand it back (moves to `ai_active`, only when none of the guardrails' handover triggers are currently true — e.g. you cannot hand back a conversation that's still flagged as a complaint).
5. **Suggest mode (the R1 default, per channel):** while `ai_active` and the channel's mode is `suggest`, the agent computes a draft reply but does not send it; the draft appears in the inbox thread with "Send" / "Edit then send" / "Discard" actions. While a channel's mode is `full_auto` (an explicit Owner/Manager setting, off by default), an `ai_active` conversation's draft sends immediately subject to every guardrail in `specs/ai-agent-guardrails.md`.
6. **No draft available is not an error.** If `AgentReplyGateway` is the stub (no real LLM key set, see `docs/TRD.md`) or the monthly spend cap has been hit (#11), the conversation behaves exactly like `handed_over` from a staff member's point of view — they see and answer the message themselves. The system never blocks a reply just because AI drafting is unavailable.
7. **Settings (Owner/Manager only), one singleton row:**
   - `tone` (free text, fed to the agent's system prompt — e.g. "warm, concise, uses emoji sparingly"),
   - `languages` (subset of Bangla/Banglish/English the agent is allowed to reply in),
   - `business_hours` (per-day open/close, Asia/Dhaka),
   - `blocked_words` — a reference to the same brand-name-guard list the catalog already uses (`specs/merchandising.md`), not a second list,
   - `order_value_limit_poisha` (handover trigger, `specs/ai-agent-guardrails.md` #6c),
   - `reply_cap_per_conversation` (default 20, `specs/ai-agent-guardrails.md` #5),
   - `monthly_cost_cap_poisha` (new, `docs/TRD.md`) — 0/unset means no cap,
   - per-channel `mode` (`suggest` | `full_auto`) and `paused` switch,
   - `fallback_message` (shown when the agent/gateway is down, per PRD non-functional requirement).
   Every save is audit logged (full before/after), same as every other Settings sub-area.
8. **Test chat:** any permitted staff member can open a sandbox conversation that uses the exact current (or a staged, unsaved) settings draft, talks to the real tool set in read-only mode (catalog/stock/delivery reads are real; `create_order_draft` is **disabled** in test chat — it returns a fixed "this is a test, no order was created" response rather than a real draft), and never appears in the real shared inbox or counts toward the reply cap/spend cap.
9. **Monthly spend cap:** `AgentReplyGateway` calls are metered (tokens or a flat per-call estimate, provider-dependent) and summed per calendar month (Asia/Dhaka). Once the running total reaches `monthly_cost_cap_poisha`, every channel's AI drafting stops for the rest of the month (falls back to #6's human-only behaviour) and the Owner/Manager sees a dashboard banner; the cap resets at the start of the next month. This never blocks a human from answering — only AI drafting.
10. **Website chat widget** (`apps/web`): a chat bubble, present on every storefront page, opens a conversation on the `website` channel. No login required. Reuses the same `Conversation`/`Message` model and the same suggest-mode/full-auto behaviour as any other channel — there is nothing website-specific about the agent's rules, only the channel adapter.
11. **Messenger channel**, until the owner has a real Meta app/Page token saved in the credential registry, is a logging stand-in (`MessengerChannelGateway`, same shape as `LoggingSmsGateway`): inbound webhook calls are accepted and logged but no real Page exists to receive them in practice, and outbound sends are logged, not actually delivered. Once a real token is set, the same interface delivers for real — no code change, a Settings change only.
12. **Order drafts** created by the agent (`specs/ai-agent-guardrails.md` #15) appear in the existing `/admin/orders` confirmation queue, tagged "AI draft," with a link back to the originating conversation in the shared inbox — no second order queue.

## Data and API (tables, endpoints, events)
New `messaging` bounded context (DDD/hexagonal, mirrors every existing context).

**Tables:**
- `conversations` (`id`, `channel` enum [`website`,`messenger`,`instagram`,`whatsapp`], `external_thread_id`, `customer_id` nullable, `status` enum [`ai_active`,`handed_over`,`closed`], `assigned_staff_id` nullable, `tags` text[], `window_expires_at` nullable — Meta's 24h/7d rule, `created_at`, `last_message_at`).
- `messages` (`id`, `conversation_id`, `direction` [`inbound`,`outbound`], `sender` [`customer`,`agent`,`staff:<id>`], `body`, `tool_calls` jsonb nullable, `flagged_injection` boolean default false, `is_draft` boolean default false, `created_at`).
- `agent_settings` (singleton row, same idiom as `tracking_settings`/`home_layout_settings` — see fields in Behaviour #7).
- `agent_usage_ledger` (`id`, `month` date, `estimated_cost_poisha`, `call_count`) — one row per calendar month, incremented per `AgentReplyGateway` call; backs #9.

**Endpoints (all under `/admin/messaging`, Owner/Manager/Support unless noted):**
- `GET /admin/messaging/conversations` — list/filter per Behaviour #2.
- `GET /admin/messaging/conversations/:id` — full thread.
- `POST /admin/messaging/conversations/:id/take-over` / `/hand-back` — per #4.
- `POST /admin/messaging/conversations/:id/send` — send or edit-then-send a draft, or a fresh staff message.
- `GET/PUT /admin/messaging/settings` — per #7, Owner/Manager only.
- `POST /admin/messaging/test-chat` — sandboxed turn, per #8, Owner/Manager/Support.
- Public, unauthenticated: `POST /messaging/website/message`, `GET /messaging/website/conversation/:sessionId` (website widget's own thread, scoped to its session id the same way the cart is).
- Webhook: `POST /webhooks/messenger` (stand-in per #11 until real credentials exist; verified the same way every other webhook in this codebase is — signature check first, store the event id, respond fast).

**Events:** `messaging.conversation_handed_over`, `messaging.draft_sent`, `messaging.settings_updated`, `messaging.spend_cap_reached`, plus every event already defined in `specs/ai-agent-guardrails.md`'s Data and API section (reused, not redefined).

## Edge cases and failure paths
- Owner sets the LLM key, then unsets it mid-launch (e.g. cost scare) → `AgentReplyGateway` falls back to the stub immediately; open `ai_active` conversations degrade to human-only (#6), nothing crashes, nothing is lost.
- A channel is set to `full_auto` and the monthly cap is hit mid-conversation → the in-flight conversation does not send its pending draft; it's surfaced to the inbox as if handed over, with a system note explaining why.
- Website visitor closes the tab mid-chat and returns later → same session id reopens the same `Conversation` (per #10), not a new one, as long as the session cookie is still valid.
- Test chat is used to try a provocative/injection-style message → same ignore-and-log behaviour as a real conversation (`specs/ai-agent-guardrails.md` #8), so staff can verify the guardrail actually holds before trusting it live.
- Two staff members try to take over the same conversation within a second of each other → the second request is rejected (optimistic concurrency on `assigned_staff_id`), not silently overwritten.
- Messenger's 24-hour window closes while a conversation is still `ai_active` → conversation is tagged `window_closing`/`window_closed` in the inbox per `specs/ai-agent-guardrails.md` #11; no outbound send is attempted.

## Security notes (authorization, input, abuse)
- The public website-chat endpoints get the same rate-limiting and input-validation posture as checkout (`specs/checkout.md`) and the customer OTP endpoints — a public endpoint with no auth is still a public endpoint.
- The Messenger webhook is verified exactly like every other webhook in this codebase (signature check, stored event id, fast response, queued processing) — no exception for this one because it's "just chat."
- `agent_settings` writes are Owner/Manager only and audit logged, matching every other Settings sub-area's precedent.
- The LLM provider API key is a `CREDENTIAL_REGISTRY` entry (Owner-only, AES-256-GCM encrypted, never round-tripped to the browser) — never an environment variable, per `project_credential_storage_design` and `docs/TRD.md`.
- Test chat's disabled `create_order_draft` is enforced server-side (the tool simply isn't wired for test-chat calls), not by asking the model not to use it.
- Every security property already specified in `specs/ai-agent-guardrails.md`'s Security notes (tool scoping, ownership checks, no PII leakage, no secrets in logs) applies unchanged to every channel this spec adds.

## Acceptance criteria (checklist)
- [ ] A customer can open the website chat widget with no account and get a response (human or AI) without any Meta/Messenger setup existing.
- [ ] The shared inbox shows conversations from every configured channel in one list, correctly filterable by channel and status.
- [ ] Suggest mode never sends a message without an explicit staff click; full-auto mode is off by default per channel.
- [ ] Turning off/unsetting the LLM credential degrades every open conversation to human-only behaviour without an error state.
- [ ] The monthly spend cap, once reached, stops AI drafting for the rest of the calendar month and visibly banners the admin, then resets next month.
- [ ] Test chat never creates a real order draft and never appears in the real inbox or usage ledger.
- [ ] An AI-drafted order appears in the existing confirmation queue tagged "AI draft" with a working link back to its conversation.
- [ ] Every setting change is audit logged with before/after.
- [ ] The Messenger webhook, before any real Page token is configured, accepts and logs calls without attempting a real Graph API send.

## Test cases
1. Fresh website visitor sends a message with no LLM key configured → conversation appears in the inbox as `ai_active` with no draft; a staff reply works normally.
2. Owner sets a real LLM key → the same scenario now shows a draft in suggest mode; staff can edit, send, or discard it.
3. Channel set to `full_auto`, draft generated, no handover trigger fires → message sends without staff action, respecting the reply cap.
4. Reply cap reached mid-conversation → forced handover (cross-reference `specs/ai-agent-guardrails.md` test case 12).
5. Monthly spend cap reached → AI drafting stops store-wide for every channel still in the current month; a banner appears in admin; next calendar month it resumes.
6. Two staff members click "Take over" on the same conversation within the same second → exactly one succeeds.
7. Test chat: send an injection-style message → ignored/logged per guardrails #8, and no entry appears in the real shared inbox afterward.
8. Test chat: attempt to trigger `create_order_draft` → returns the fixed test-only response, no row appears in `orders`.
9. Messenger webhook receives a call with an invalid signature → rejected before any processing, per the codebase's standard webhook-verification posture.
10. Website visitor closes and reopens the browser within the session lifetime → resumes the same conversation, not a new one.

## Out of scope
- Everything `specs/ai-agent-guardrails.md` already marks out of scope (Instagram/WhatsApp channels, knowledge base, review/metrics, the regression test suite) — unchanged here.
- Real Meta Business/app-review setup steps themselves (owner-driven, external, not a code task).
- Any implementation work at all, until the owner gives the go-ahead per `docs/TRD.md`.
