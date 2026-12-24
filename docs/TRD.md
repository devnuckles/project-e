# Queen's Export: Technical Requirements Document

This is the first section of the project's TRD (AGENTS.md lists `docs/TRD.md` as a core doc; everything built before this feature went straight from `docs/PRD.md` to `specs/` without one, so this file starts scoped to the one feature that needed an explicit build/cost design before anyone writes a line of code for it). Add further sections here the same way, as a feature needs one.

## AI sales agent: build and cost design

PRD reference: "AI sales agent: requirements and guardrails" (R1). Behaviour/guardrails/tool contract: `specs/ai-agent-guardrails.md`. Admin console feature spec: `specs/ai-sales-agent.md`.

**Decision (owner, 2026-12-24): write the plan now, build it last — right before the marketing push, not now.** Nothing in this section should be implemented until the owner says to start. This document and the two specs above exist so that start can happen quickly and correctly when the time comes, without re-deriving the design from scratch.

### Why last, and why that's fine

The agent's value only exists once there's marketing traffic to answer. Building it first would mean it sits idle while Catalog/Orders/Fulfilment (already built) carry the real pre-launch work. Everything the agent depends on — catalog, stock, delivery estimate, policies, order creation — already exists and is stable, so this feature is pure addition, not a blocker for anything already shipped.

### The cost problem, and how a low-budget founder manages it

The owner's real constraint: little or no budget for a paid LLM API before the business earns anything. Three things make this manageable rather than scary:

1. **Most of the feature costs nothing and can be built and used today.** The shared inbox, the website chat widget, conversation/message storage, settings, and "suggest mode" do not require an LLM at all — a human reading the inbox and typing replies is a legitimate, fully functional version of this feature (it's literally what "suggest mode" degrades to if no draft is suggested). Per `specs/ai-sales-agent.md`, build this part whenever convenient — it's a real, usable support inbox from day one, not a stub waiting on AI.
2. **The actual AI drafting is one small, swappable piece** — an `AgentReplyGateway` port (same shape as `SmsGateway`/`PaymentGateway`): a `StubAgentGateway` (rule-based keyword matching against the knowledge base / FAQ, zero cost, good enough for "test chat" and early suggest-mode) stands in until a real LLM key is added, exactly like `LoggingSmsGateway`/`UnverifiedPaymentGateway` stand in today. Flipping to a real model is a Settings change, not a redeploy.
3. **When it's time to add a real model, use the cheapest capable one, not a flagship one.** Recommendation: **Claude Haiku** (the cheapest current Claude model) called through the tool contract in `specs/ai-agent-guardrails.md`. Reasoning:
   - Most conversations are simple catalog/stock/delivery lookups the tools already answer deterministically — the model's job is mostly to read a tool result and phrase a short reply, which a small/cheap model does well.
   - R1 ships in **suggest mode by default** (PRD, confirmed) — a staff member approves every message before it sends, so a bad or confused cheap-model reply never reaches a customer unseen; this is itself a cost-safety feature, not just a trust one.
   - The existing reply cap (20 AI replies/conversation, `specs/ai-agent-guardrails.md` #5) bounds worst-case spend per conversation to a known, tiny number of tokens.
   - Do **not** self-host an open-source model. At this traffic scale (a single-VPS, pre-launch store) the ops cost and complexity of running an inference server is higher than paying fractions of a cent per conversation to a hosted API — self-hosting is the wrong trade here, not a free lunch.
4. **Add one more guardrail beyond what the guardrails spec already has: a monthly spend cap.** `specs/ai-sales-agent.md` adds an Owner-set `monthly_cost_cap_poisha` setting; crossing it auto-pauses AI drafting for the rest of the month (falls back to suggest-mode-with-no-draft — the human-only inbox from point 1) rather than ever surprising the owner with a bill. This is new, beyond what the PRD literally asked for, because "I don't have money for this" is exactly the failure mode a hard cap exists to prevent.

### Where the LLM key lives

Like every other third-party credential in this project (`project_credential_storage_design` — SSLCommerz, SMS, Pathao, Steadfast all live in admin Settings, DB-backed, AES-256-GCM encrypted, Owner-only, never in `.env`), the LLM provider's API key is a new entry in the existing `CREDENTIAL_REGISTRY` (`store-settings` module), not an environment variable. Until the owner sets it, `AgentReplyGateway` resolves to the stub — the same "unset credential → logging stand-in, never a crash" rule the codebase already follows everywhere else.

### Architecture sketch (for whoever builds this)

- New bounded context: **Messaging** (`apps/api/src/modules/messaging`), DDD/hexagonal like every other context.
  - Domain: `Conversation` (channel, customer ref or anonymous website visitor id, status: open/handed-over/window-closed/closed), `Message` (direction, sender, body, tool calls made, flagged-injection flag), `AgentSettings` (singleton row, same idiom as `tracking_settings`/`home_layout_settings`: tone, languages, business hours, blocked-words list reference, order value limit, reply cap, per-channel pause switch, monthly spend cap).
  - Ports: `ChannelGateway` (one implementation per channel — `WebsiteChatChannel` needs no external account at all; `MessengerChannelGateway` is a logging stand-in until a real Meta Page token exists in the credential registry, same pattern as couriers/SMS/payments), `AgentReplyGateway` (stub now, Claude Haiku later), the read-only tool set from `specs/ai-agent-guardrails.md`'s Data and API table (each tool is a thin adapter calling an existing use case from Catalog/Inventory/Ordering/StoreSettings — no new business logic, only new read-only call sites into contexts that already exist).
  - `create_order_draft` is the one mutating tool; it calls Ordering's existing `PlaceOrder` (or an equivalent use case) unchanged, tagged `source = "ai_agent"`, exactly as `specs/ai-agent-guardrails.md` #15 already specifies — no new order-creation path, no new stock-reservation path.
- `apps/admin` gains a Messaging section: shared inbox, agent settings, test chat (detailed UI in `specs/ai-sales-agent.md`).
- `apps/web` gains a chat bubble (website channel), reusing the Messaging context's conversation/message endpoints — no separate "web chat" backend.
- Real Messenger integration (webhook verification, Human Agent tag, 24-hour/7-day window tracking) is the one piece that needs the owner to actually create a Meta Business account, a Facebook Page, and go through app review — that's an external, owner-driven prerequisite, not something to simulate past the stand-in stage. Build against the stand-in until that's in motion.

### Build order when the owner says go

1. Messaging domain + `AgentSettings` + website chat widget + shared inbox admin UI + `StubAgentGateway` (test chat works, a human can answer real website chats, zero LLM cost).
2. Wire a real `AgentReplyGateway` (Claude Haiku) behind the existing tool contract, suggest-mode only, website channel only, monthly spend cap on.
3. Meta app setup (owner-driven) → `MessengerChannelGateway` goes live, still suggest-mode.
4. Full-auto per channel, once trust is established — a Settings toggle, not a rebuild.
5. R2+ (Instagram, WhatsApp, knowledge base, review/metrics) per the PRD's own release split — out of scope until R1 above is live and working.
