# Queen's Export: Web App PRD (storefront, admin and AI sales agent)

Dec 16, 2026 · @Rex

## Summary

Queen's Export needs one mobile-first web app with three parts: a Bangla and English storefront, an admin panel for stock, orders and couriers, and an AI sales agent that answers customers on Messenger, Instagram and WhatsApp from the same live catalog.

The shop sells export-quality women's wear (jeans, wide-leg, baggy, palazzo, tees, shirts, tops) bought as QC-passed lots from Bangladeshi factories and buying houses. Retail launches first. A separate wholesale site for worldwide buyers follows later.

Decisions this plan is built on:

- **Trust is the product.** Every item shows proof of quality (QC photos, fabric details, measured size charts, real-body videos) and one honest price on every channel.
- **Stock is sold by lot and size.** Export surplus arrives in limited lots with broken size runs, so the admin tracks lots, per-size stock and true landed cost, and the storefront sells in "drops".
- **Cash on delivery is the default.** Most orders will be COD, so order confirmation, an advance delivery charge outside Dhaka and a courier fraud check are core features, not extras.
- **One brain for sales chat.** The AI agent reads the same catalog and stock as the website, takes orders, and hands over to a person when unsure. Messenger comes first; WhatsApp follows because it bills per message.
- **Own label only.** The admin blocks foreign brand names in titles, tags and AI replies, to avoid trademark takedowns.
- **Build in stages.** MVP sells and ships orders. Later releases add reviews, exchanges, the full AI console and reports. Wholesale is a separate phase.

This PRD covers retail. The technical requirements document (TRD), detailed specs and UI design come next, in that order.

## Feature plan at a glance

The build splits into four releases. Release 1 is the smallest set that can take a real order, ship it and be answered by the AI agent. Wholesale is a separate later release.

| Release | Customer app | Admin panel | AI sales agent |
| --- | --- | --- | --- |
| **R1 · MVP: sell and ship** | Bangla and English catalog; product pages with QC proof and measured size charts; guest checkout with COD and online payment; SMS or WhatsApp order confirmation; tracking page; policy pages; WhatsApp and Messenger order buttons | Roles and login; products, variants and per-size stock; purchase lots with landed cost; orders with status flow and a confirmation queue; booking with Pathao and Steadfast, labels and invoices; COD risk flags; basic dashboard; delivery and legal settings | Messenger and website chat answering price, size, stock and delivery from the live catalog; drafts orders for staff approval; hands over to a person in a shared inbox |
| **R2 · Build trust and repeat** | Phone-OTP accounts; saved addresses; wishlist; back-in-stock alerts; verified photo reviews; exchange requests; coupons; drop and launch pages; abandoned-cart reminders | Customer profiles with COD success score and blocklist; returns and exchanges; promotions; content and SEO tools; review moderation; COD cash reconciliation; CSV import; reports on sales, margin by lot and size sell-through | Instagram DMs and comment replies; WhatsApp; order status and exchange intake; knowledge-base editor; conversation review and metrics |
| **R3 · Scale** | Size recommendation; bundles; referral and loyalty; personalised home page; growth content in Bangla and English | Automatic courier status sync and failed-delivery workflows; sell-through forecast by lot; ad ROAS through Meta Conversions API; staff performance; fine-grained permissions | Places orders on its own within limits; follow-ups inside messaging windows; test suite of sample conversations; cost dashboard |
| **R4 · Wholesale (later)** | Separate B2B site: buyer accounts with approval, MOQ and price tiers, quote requests, line sheets, USD display | Buyer management; quotes and proforma invoices; stock allocation between retail and wholesale; export documents | English inquiries and quote intake |

The next three sections cover goals, users and the detailed requirements behind each cell.

## Goals, non-goals and success metrics

The app succeeds if a customer on a phone can order in about two minutes, and the owner can see profit per lot every day.

**Goals**

- A first-time customer on a mid-range Android phone finds a product, picks a size and places a COD order without creating an account.
- Every COD order is confirmed, and risky ones are flagged before dispatch.
- A size that is not in stock can never be sold.
- Most pre-sale chat questions are answered correctly and instantly on Messenger, Instagram, WhatsApp and the website.
- The owner sees orders, cash due from couriers and profit by lot in one dashboard.

**Non-goals for retail (R1 to R3)**

- A marketplace for other sellers.
- Native iOS and Android apps. The storefront is a fast installable web app (PWA) instead.
- Accounting or ERP features beyond CSV export.
- Multiple warehouses or multi-currency. Wholesale (R4) covers foreign currency.

**Success metrics.** Targets are proposed starting points; review them after 30 days of real data.

| Metric | Proposed target | Measured by |
| --- | --- | --- |
| Checkout completion (started to placed) | 60% or more | Analytics funnel |
| Largest Contentful Paint on 4G mid-range Android | 2.5 s or less at the 75th percentile | Field speed data |
| Orders sold for a size not in stock | 0 | Admin stock log |
| COD refusal rate outside Dhaka | 10% or less | Courier status data |
| Orders confirmed before dispatch | 100% | Order log |
| Order placed to dispatched | 24 hours or less | Order timestamps |
| AI chats resolved without a person | 70% or more | AI console |
| AI reply time | 30 s or less, every message (Meta's rule for automated bots) | Message logs |
| Chats where the AI stated a wrong price or stock | 0 | Review of flagged chats |
| Revenue from repeat customers (R2 onward) | Baseline at 90 days, then set a target | CRM report |

## Users and roles

Two audiences use the app directly (customers and the shop team), and the AI agent acts on both channels as a system user with limited permissions.

| Role | Who | Main jobs in the app |
| --- | --- | --- |
| Customer | A woman aged 18 to 34, mostly on a phone, arriving from Facebook or Instagram; students, young professionals, modest-fashion buyers | Find a style, check size and quality proof, order with COD or online payment, track the parcel, ask for an exchange |
| Owner | The business owner | Everything, including costs, profit, staff access, legal and payment settings |
| Manager | Operations lead | Catalog, lots and stock, promotions, reports, customer risk decisions; no access to payment keys or staff management |
| Order desk | Staff who confirm orders | Confirmation queue, call or message customers, edit orders, flag risky orders |
| Packer and dispatcher | Warehouse staff | Pick and pack list, print labels and invoices, book couriers, mark dispatched and returned |
| Support agent | Staff who answer chats | Shared inbox, take over from the AI, exchange and complaint handling |
| Content editor | Marketing helper | Banners, drop pages, blog, SEO fields, reviews moderation; no order or cost access |
| AI sales agent | System user | Read catalog and stock, answer questions, build order drafts, escalate to a person; cannot change prices, discounts or stock |
| Wholesale buyer (R4) | Overseas retailer or reseller | Browse line sheets, request quotes, place wholesale orders |

Customers never need an account to order. Every staff action is recorded in an audit log with who, what and when.

## Customer web app: requirements

The storefront is mobile-first and must work well inside the Facebook and Messenger in-app browsers, where most visitors arrive. A tag such as (R2) marks the release; anything untagged ships in R1.

### Storefront and discovery

- **Home page:** current drop, six categories (jeans, wide-leg and palazzo, baggy and cargo, T-shirts, shirts, tops), a trust strip (QC passed, cash on delivery, size exchange), new arrivals and best sellers.
- **Categories and filters:** filter by size in stock, fit, colour, fabric and price; sort by newest and price. Only sizes in stock can be picked.
- **Drops and collections (R2):** scheduled launch pages with a countdown and honest low-stock messages ("3 left in M") taken from real stock.
- **Search:** typo-tolerant, works in Bangla, English and Banglish spellings (for example "palazu" and "jins").
- **Bangla and English:** one-tap language switch on every page, Bangla first for visitors whose browser is Bangla, prices in ৳.
- **Speed:** meets the performance targets in the non-functional section; installable as a home-screen app (R2).
- **SEO:** server-rendered pages, product structured data, sitemap, clean URLs, canonical and language tags.

### Product page

- **Gallery:** up to 8 photos and a short try-on video; zoom; colours must match the real garment.
- **Proof of quality:** a QC panel with the lot's QC date, fabric composition and weight, and stitching close-ups. Every claim comes from fields filled in the admin, never free text.
- **Measured size chart:** waist, hip, rise, inseam, thigh and length per style in cm and inches, plus the model's height and size worn.
- **Size advisor (R2):** the customer enters waist, hip and height and gets a suggested size. Fit feedback from reviews improves it (R3).
- **Live stock by size:** each size shows in stock or sold out.
- **Price:** one price on every channel. A compare-at price shows only if the item was really sold at that price.
- **Delivery information:** estimate, charge and COD availability for the customer's district, before checkout.
- **Order buttons:** Add to cart, plus Order on WhatsApp and Order on Messenger with the product and size pre-filled.
- **Sharing:** link previews with a clean image and price.

### Cart and checkout

- **Guest checkout:** name, phone, full address, and district and thana picked from a searchable list. No password.
- **One-page checkout:** order summary, editable quantity and size, and a sticky Place order button on mobile.
- **Payment:** cash on delivery, or online through a gateway (cards, bKash, Nagad, Rocket). Orders outside Dhaka can require an advance delivery charge, set in the admin.
- **Delivery charge:** calculated by district and shown before the order is placed.
- **Confirmation:** after placing, the customer sees "We will confirm on WhatsApp or by phone". The order starts as Pending confirmation. A one-tap confirm or cancel link follows in R2.
- **Fake and duplicate order guards:** Bangladesh phone-number validation, rate limits, and a flag when the same phone orders the same items within 30 minutes. Phone OTP only for high-risk orders (R2).
- **Consent:** a checkbox for terms and the return policy. Marketing messages and data use have their own clear, separate, revocable consent.
- **Coupons (R2) and abandoned-cart reminders (R2):** reminders only to customers who agreed to receive them.

### Orders and after-sales

- **Confirmation page and message:** order number, items, total, delivery estimate and policy link.
- **Tracking page:** find an order by number and phone; shows confirmed, packed, dispatched (with courier and consignment number) and delivered. Automatic courier status sync follows in R2.
- **Notifications:** SMS in R1; WhatsApp templates in R2. Messages cover order placed, confirmed, dispatched and delivered.
- **Invoice:** downloadable PDF with the business's legal details.
- **Exchange request (R2):** choose an order and item, give a reason and new size, add a photo, and follow the status. Eligibility follows the exchange policy.
- **Reorder (R2).**

### Account and engagement

- **Optional account (R2):** phone-OTP login, saved addresses, order history, wishlist.
- **Back-in-stock alerts (R2):** the customer asks once and gets one message when the size returns.
- **Verified reviews (R2):** only buyers can review, with photos, stars and a fit rating (runs small, true, large). Genuine reviews are never deleted except for abuse.
- **Referral and loyalty (R3).**

### Trust and content pages

- **Required pages:** About, how QC works, size guide, delivery, returns and exchange, privacy, terms, contact, in Bangla and English.
- **Business details:** the footer shows the trade licence, business ID and contact details, as the Digital Commerce Operation Guidelines require.
- **Blog and guides (R2):** styling, fabric care and seasonal lookbooks for search traffic.
- **Website chat:** the same AI agent as on social channels, as a chat bubble.

## Admin panel: requirements

The admin is a private web app, used mostly on a laptop and phone by a small team. Its job is to turn a delivery of export lots into sellable stock, then move each order from click to cash collected. A tag such as (R2) marks the release; anything untagged ships in R1.

### Access and security

- **Login:** email or phone with password; two-factor authentication available to every staff role and can be switched between optional and mandatory per role from Settings (off by default for all roles).
- **Roles:** the fixed roles from the Users section; custom permissions in R3.
- **Audit log:** every change to prices, stock, order status, settings and permissions records who, what, when and the before and after values. It cannot be edited.
- **Sessions (R2):** list and sign out active devices.

### Catalog

- **Products and variants:** title and description in Bangla and English, category, fit, fabric and weight, colours, sizes, SKU, photos and video, care notes, and the QC fields shown on the product page. Status: draft, published or scheduled.
- **Measured size chart:** measurements per size per style, reused across similar styles.
- **Brand-name guard:** titles, tags, descriptions and image text are checked against an editable list of foreign brand names. Publishing is blocked on a match. The AI agent uses the same list.
- **Media:** drag-and-drop bulk upload with automatic resizing and compression, ordering and alt text. Optional brand watermark (R2).
- **Categories and drops:** categories in R1; drop pages with a launch time and quantity cap in R2.
- **SEO fields:** URL, meta title and description in both languages.
- **CSV import and export (R2).**

### Lots and inventory

- **Purchase lots:** factory or buying house, date, invoice reference, pieces by style, size and colour, and costs (purchase, transport, QC, packaging, other). The app computes landed cost per piece by spreading shared costs across pieces.
- **QC record per lot:** date, inspector, result, defect count and photos, shown on the product page as proof.
- **Per-size stock:** on hand, reserved and available for every variant, backed by a stock ledger of every movement (purchase, sale, return, adjustment) that cannot be edited.
- **Reservation:** stock is reserved when an order is placed and released on cancellation or when the confirmation timeout passes (default 24 hours, adjustable).
- **Adjustments:** reason required (damage, count correction); manager or owner only.
- **Alerts:** low stock and broken size runs.
- **Labels and counting (R2):** print SKU barcode labels and run stock counts on a phone.

### Orders

- **Order list:** filter by status, date, district, courier and source (website, Messenger, WhatsApp, Instagram, AI agent, staff); search by phone, name or order number; saved views.
- **Order detail:** items, totals, customer, address, payments, notes, risk flags, message history and a timeline of every change.
- **Confirmation queue:** pending orders oldest first, with one-tap call, a WhatsApp template message, and confirm or cancel with a reason. Unconfirmed orders auto-cancel after the timeout.
- **Edit before dispatch:** change size, quantity or address with a live stock check, recorded in the audit log.
- **Manual orders:** staff create orders taken by phone or chat, with the same checks and a source tag.
- **AI order drafts:** appear in the queue marked as AI drafts, with a link to the chat, for staff to approve.
- **Risk flags:** duplicate order, blocked phone, low courier success rate, incomplete address, first-time high-value order outside Dhaka.
- **Bulk actions:** confirm, print labels, book couriers, export.

### Fulfilment and couriers

- **Pick and pack list** sorted for the packer, printable.
- **Courier booking:** book Pathao or Steadfast per order or in bulk, with a default courier per district. The COD amount and customer details are sent automatically; the consignment number is saved.
- **Labels and invoices:** 4 by 6 inch courier labels and an A4 invoice or packing slip with Bangla text, using the brand print files.
- **Status sync:** a manual refresh in R1; automatic updates in R2. A courier notification is treated as a hint, and the app confirms the real status by asking the courier's tracking endpoint.
- **Failed-delivery queue (R2):** parcels the courier could not deliver, with call and re-attempt actions.
- **COD reconciliation (R2):** expected against received per courier statement, with differences flagged.
- **Returned parcels (R2):** scan, inspect, then restock or write off.

### Customers

- **Customer record:** orders, spend, addresses, notes and tags. Contact consent is stored with date and source.
- **Blocklist (R1):** phone numbers with a reason; orders from them are flagged automatically.
- **COD success score (R2):** delivered against refused or failed, plus the courier's success rate for that number where the courier provides it.
- **Data requests (R2):** export or delete a customer's data on request, logged in the audit trail.

### Returns and exchanges (R2)

- A request queue with a policy check (days since delivery, item condition, size available), approve or reject with a reason, an exchange order with reserved stock, a reverse-pickup booking, and refund tracking for prepaid orders within the legal time.

### Promotions and content

- **Banners and home sections** with schedule (R1).
- **Coupons (moved to R1 at the owner's request, 2026-12-18):** percentage or fixed, minimum order, per-customer limit, validity, product or category scope. Spec: `specs/coupons.md`.
- **Pages, blog and redirects (R2).**
- **Review moderation (R2):** approve, reply, flag abuse. Genuine negative reviews stay.

### Reports and dashboard

- **Dashboard (R1):** today's orders and revenue, pending confirmation, ready to dispatch, COD due from couriers, low stock.
- **Sales (R1):** by day, category, product and channel; CSV export.
- **Profit by lot (R2):** revenue less landed cost and delivery losses, with sell-through by size.
- **COD refusals (R2):** by district and courier.
- **Ad attribution (R3):** orders and ROAS by campaign.
- **AI report (R2):** chats, resolution rate, handovers, orders and message costs.

### Settings

- **Store and legal (R1):** name, logo, trade licence, business ID, contact details, policy texts in both languages.
- **Delivery zones and charges (R1):** Dhaka city, Dhaka suburbs, outside Dhaka; per zone, a charge mode of fixed amount, free, or per-kg (base charge plus a rate per kg over the first); a store-wide free-delivery threshold (order subtotal at or above it overrides any zone's charge to free); advance delivery charge rules; COD on or off per zone.
- **Payments and couriers (R1):** gateway and courier credentials (owner only), enabled methods, default courier per district.
- **Message templates (R1):** SMS, WhatsApp and email text in Bangla and English with variables.
- **Tracking (R1):** Meta Pixel and Conversions API, Google Analytics.

### Permissions by role

Full = can view and change. View = can look but not change. A dash = no access.

| Area | Owner | Manager | Order desk | Packer | Support | Content editor |
| --- | --- | --- | --- | --- | --- | --- |
| Catalog and prices | Full | Full | View | View | View | Full |
| Lots, costs and profit | Full | Full | – | – | – | – |
| Stock adjustments | Full | Full | – | – | – | – |
| Orders | Full | Full | Full | View | View | – |
| Courier booking and labels | Full | Full | View | Full | – | – |
| Customers and blocklist | Full | Full | Full | – | View | – |
| Returns and exchanges | Full | Full | Full | Full | Full | – |
| Promotions and content | Full | Full | – | – | – | Full |
| Reports | Full | Full | View | – | – | – |
| AI console | Full | Full | View | – | Full | – |
| Settings, payments and staff | Full | – | – | – | – | – |

## AI sales agent: requirements and guardrails

One AI agent answers customers on every channel from the same catalog, stock and policies as the website, and a person can take over any chat at any time. It starts on Messenger and the website chat in R1, adds Instagram and WhatsApp in R2, and takes more responsibility in R3.

### What it can and cannot do

| The agent can | The agent cannot |
| --- | --- |
| Answer questions about price, sizes, colours, fabric, stock and delivery in Bangla, Banglish and English | Change prices, give discounts or invent offers |
| Suggest a size from the customer's waist, hip and height using the measured size chart | State any quality claim that is not stored in the product's QC fields |
| Send photos, videos and product links | Mention foreign brand names (it uses the same blocked-name list as the admin) |
| Check live stock for a size before promising it | Promise a delivery date outside the configured estimate |
| Build a cart, collect name, phone and address, and create an order draft | Take card or mobile-wallet details in chat; it sends a payment link instead |
| Send an order summary and the tracking link | Share any other customer's data |
| Take an exchange request (R2) and quote the exchange policy | Decide refunds, complaints or policy exceptions; a person does |

### Hand over to a person

The agent stops and hands over when:

- the customer asks for a person;
- the message is a complaint, a refund or a dispute, or the customer sounds upset;
- the order value is above a limit set in the admin;
- the address is still unclear after two tries;
- the agent is unsure, or has not understood after two tries;
- the question is about wholesale or bulk buying.

A handover creates a tagged chat in the shared inbox with a summary of what the customer wants. Outside staff hours the agent collects the details and tells the customer when a person will reply.

### Channel rules the design must follow

- **Messenger and Instagram:** businesses can reply for 24 hours after the customer's last message (up to 7 days after a Click-to-Messenger or Click-to-Direct ad). After that only a person can reply, using the Human Agent tag for up to 7 days, which needs Meta app approval. Fully automated bots must reply to every input within 30 seconds. The agent introduces itself as an automated assistant at the start of a chat. ([Meta policy](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy))
- **WhatsApp:** since 1 October 2026 free-form replies inside the 24-hour window are billed per message, with 1,000 free service messages per business number each month, and rates vary by country. Chats that start from a Click-to-WhatsApp ad get a free entry-point window of up to seven days. Check the Bangladesh rate in Meta's rate card before launch. ([SendPulse summary](https://sendpulse.com/blog/whatsapp-service-message-pricing))
- **Cost design:** the agent answers in as few messages as it can, uses buttons and combined replies, and has a cap on AI replies per conversation. Messenger and the website chat come first because they carry no per-message fee.

### Admin console for the agent

- **Shared inbox (R1):** one inbox for Messenger, Instagram, WhatsApp and website chat, with assignment, tags, notes, and take over or hand back in one click.
- **Suggest mode (R1):** the agent drafts a reply and staff send it, for the first weeks of use. Switching a channel to full auto is a setting.
- **Knowledge base (R2):** editable answers for delivery, payment, exchange policy, size help and brand story, in Bangla and English. The agent answers policy questions only from here.
- **Settings (R1):** tone, languages, business hours, blocked words, order value limit, reply cap per conversation, and a pause switch per channel. A fixed fallback message runs if the agent is down.
- **Test chat (R1):** try the agent before publishing a change.
- **Review and metrics (R2):** rate any chat, see resolution rate, handovers, orders won, response time and message cost.
- **Test suite (R3):** a set of about 50 real-style conversations in Bangla, Banglish and English that must pass before each agent change goes live. Passing means no wrong price or stock, correct handover on complaints, and no blocked brand names.

### Data and privacy

- The agent sees only what it needs: the catalog, stock, policies, and the current customer's own chat and orders.
- Customers are told how their chat data is used, and consent for follow-up messages is asked separately.
- How long chats are kept is set with legal advice and stated in the privacy policy.

## Business rules

These rules apply on every channel (website, chat and staff-created orders), so the same order gets the same treatment wherever it starts.

### Order status flow

No order is packed before it is confirmed.

Main flow: **Pending confirmation → Confirmed → Packed → Dispatched → Delivered**

Exits: **Cancelled** (before dispatch, stock is released), **Refused** (after dispatch, the parcel returns to the shop) and **Exchange** (after delivery, R2).

A COD order waits in Pending confirmation until a person or the customer confirms it. Until the parcel is dispatched, cancelling frees the reserved stock; after dispatch, a refusal brings the parcel back to the shop.

### Rules

| Topic | Rule |
| --- | --- |
| Stock reservation | Stock is reserved when an order is placed, released on cancellation or timeout, and deducted when the parcel is dispatched. A last unit can only be reserved once; the second customer sees "sold out" at checkout with similar items. |
| Confirmation | A COD order must be confirmed by a person or by the customer's confirm link before it is packed. Unconfirmed orders auto-cancel after the timeout (default 24 hours) and the customer is told. |
| Delivery charge | Set by zone in the admin and shown before the order is placed, identical on every channel. |
| Advance delivery charge | Orders outside Dhaka can require the delivery charge to be paid online first, to cut refusals. The customer is told before ordering. |
| Prepaid orders | Follow the Digital Commerce Operation Guidelines 2021: deliver within 5 days in the same city and 10 days elsewhere; if the item cannot be supplied, tell the customer within 48 hours and refund in full within 72 hours; take no more than 10% advance for items that cannot reach the courier within 48 hours. |
| Cancellation | A customer can cancel before dispatch. After dispatch it becomes a refusal or return. |
| Exchange and return (proposed, owner to confirm) | Size exchange within 3 days of delivery if tags are intact and the size is in stock; the customer pays return delivery unless the item is faulty or wrong; refunds only for faulty or wrong items. |
| Pricing | Selling price covers landed cost, delivery and COD fees, a refusal reserve and margin. The admin warns when margin falls below a floor set by the owner and blocks a price below landed cost unless the owner approves. |
| Foreign brand names | Blocked in the catalog, in copy and in AI replies. The lot QC checklist includes "buyer labels removed or covered". |
| Reviews | Only verified buyers can review. Genuine reviews are not deleted or manipulated. |
| Personal data | Collected for a stated purpose with explicit, separate and revocable consent, kept no longer than needed, and deletable on request. See the non-functional section. |
| Money | Prices in whole taka (৳). One price per item across all channels. |
| Order numbers | Unique and sequential, for example QE-2026-000123. |

## Integrations

Couriers, payments and Meta are the integrations that block launch. Courier details below come from third-party developer kits that wrap the official APIs, so confirm each in the courier's own developer portal during the TRD.

| Integration | Used for | Notes |
| --- | --- | --- |
| Pathao Courier Merchant API | Book single and bulk parcels, price calculation, city, zone and area lists, tracking, status webhooks | An order needs the store, recipient, delivery type, weight and the COD amount to collect. The API can also return a customer's delivery success rate by phone. ([developer kit docs](https://packagist.org/packages/devrkb21/pathao-laravel)) |
| Steadfast Courier API | Book single and bulk parcels (up to 500 per call), status by consignment, tracking code or invoice, balance, status webhooks | Webhooks use a callback URL and bearer token. A bulk call can succeed while single orders in it fail, so check each result. ([developer kit docs](https://packagist.org/packages/steadfast-courier/steadfast-laravel-package)) |
| Courier status handling | Keep order status correct | Treat a courier notification as a hint and confirm the real status by calling the courier's tracking endpoint; some kits note couriers do not sign webhook payloads. ([kit notes](https://packagist.org/packages/amdadulhaq/bd-courier-laravel)) |
| Payment gateway | Prepaid orders and advance delivery charges | SSLCommerz covers cards, bKash, Nagad and Rocket in one integration. Verify every payment on the server through the gateway's validation call before marking an order paid. A direct bKash merchant account needs a trade licence. |
| SMS gateway | OTP, order updates, fallback when chat is not available | A Bangladeshi bulk-SMS provider with a registered sender ID, chosen in the TRD. |
| Meta Messenger Platform and Instagram Messaging API | AI agent on Messenger and Instagram | Needs a Facebook Page, a Meta app, business verification and app review (the Human Agent tag needs approval). |
| WhatsApp Business Platform (Cloud API) | AI agent and order templates on WhatsApp | A dedicated business number; per-message billing applies, see the AI section. |
| Meta Pixel and Conversions API | Ad measurement and audiences | Send purchase and checkout events from the server and the browser with a shared event ID so they are counted once. |
| Google Analytics 4 and Search Console | Site analytics and search performance | Product feed for Google Merchant Center can follow in R3. |
| Email service | Invoices and account messages | Transactional email only. |
| Media storage and CDN | Photos and video | Automatic resizing to modern formats; the target region is decided in the TRD with the data rules in mind. |
| AI model provider | The sales agent's language model | Claude through the API is the planned model; its cost per conversation is measured in R1. |
| Address data | District and thana lists | A maintained list mapped to each courier's zone names. |
| Monitoring | Errors, uptime, slow pages | Alerts to the owner for checkout and courier failures. |

## Non-functional requirements

Speed on cheap phones, safe handling of customer data and graceful failure when a courier or gateway is down matter most for this shop.

| Area | Requirement |
| --- | --- |
| Performance | Largest Contentful Paint of 2.5 s or less at the 75th percentile on a 4G mid-range Android phone. Initial JavaScript on home and product pages kept under about 200 KB. Images served responsive in modern formats. Admin order lists open in under 2 s with 10,000 orders. |
| Compatibility | Chrome and Samsung Internet on Android (latest three versions), Safari on iOS 16 and later, and the Facebook and Messenger in-app browsers. Admin on desktop Chrome and phone Chrome. |
| Availability | 99.5% monthly for the storefront. If the payment gateway is down, COD still works. If a courier API is down, bookings queue and retry. The chat shows a fixed fallback message if the AI is down. |
| Traffic spikes | Handles ten times normal traffic during campaigns and festivals such as Eid and Pohela Boishakh, using caching and queues for order, courier and message jobs. |
| Security | OWASP ASVS level 2 as the checklist. Two-factor login per staff role, configurable mandatory or optional from Settings (off by default), role-based access, rate limits on login, OTP and checkout, secrets kept outside the code, encryption in transit and at rest. Card details are entered on the gateway's page and never reach our server. Daily backups with a tested restore. |
| Privacy and data protection | Bangladesh's Personal Data Protection Ordinance 2025 was gazetted on 6 November 2025 with an 18-month compliance window, ending about May 2027. It requires consent that is voluntary, specific, informed and withdrawable. At collection, tell people the purpose, the retention period, who receives the data and how to withdraw. The business is responsible for its processors, so vendor contracts must carry the same duties. Confidential and restricted data must be stored in Bangladesh, so hosting region is decided in the TRD. General fines are 1 to 2% of annual turnover. This is not legal advice; confirm with a Bangladeshi lawyer. ([summary by SCL](https://bd-scl.com/insights/personal-data-protection-ordinance-2025-compliance.html)) |
| Accessibility | WCAG 2.2 AA basics: text contrast of 4.5 to 1 (orchid pink is not used for text on white), touch targets of at least 44 px, labelled form fields, keyboard use throughout the admin. |
| Localisation | Bangla and English content fields, correct Bangla font rendering, ৳ prices, Bangladeshi phone and address formats. |
| SEO | Server-rendered category and product pages, Product and Review structured data, sitemap, Bangla and English language tags, Core Web Vitals in the passing range. |
| Observability | Error tracking, uptime checks, and alerts when checkout failures, courier API errors or AI errors rise above a set rate. |
| Quality and delivery | Automated tests for checkout, stock and courier booking; a staging site; releases that can be rolled back; weekly releases in the build phase. |
| Data portability | CSV export for products, orders and customers, so the business is never locked in. |

## Analytics and reporting

The app records what the owner needs to decide what to buy, advertise and fix, and nothing that is not covered by consent.

| Group | What is recorded | Used for |
| --- | --- | --- |
| Shopping funnel | List and product views, size picked, add to cart, checkout started, payment method chosen, order placed, order confirmed | Finding where mobile customers drop out |
| Source | Campaign tags, Facebook click ID, landing page, and the channel an order came from (website, Messenger, WhatsApp, Instagram, AI agent, staff) | Knowing which ads and channels bring paying customers |
| Ads | Purchase and checkout events sent from browser and server with a shared event ID, so each is counted once | Return on ad spend and better audiences |
| Operations | Time to confirm, share of orders confirmed, order to dispatch time, delivery and refusal rate by district and courier, days until COD cash arrives | Cutting COD losses and delays |
| Stock and margin | Sell-through and days to sell by lot and size, margin after landed cost | Deciding which lots and sizes to reorder |
| AI agent | Chats, resolution rate, handovers, orders won, flagged wrong answers, message and model cost per conversation | Keeping the agent accurate and affordable |
| Customers | Repeat purchase rate, exchange rate, review rate | Judging quality and loyalty |

Tracking respects each visitor's consent choice. Phone numbers and addresses stay out of analytics tools; only the hashed values that Meta requires for matching are sent, and only with consent.

## Wholesale phase (R4)

Wholesale is a separate B2B site on its own address, built on the same catalog, stock and admin, and started only after retail runs steadily. It sells differently from retail: buyers are businesses abroad, orders are large, and payment is not COD.

- **Buyer accounts with approval:** company details, country and business proof; the owner approves before prices show.
- **Line sheets and catalogs:** downloadable PDF and online catalog by lot, with photos, fabric, sizes and size ratios.
- **MOQ and price tiers:** minimum order quantity per style and lot, tiered prices, and prices in USD with the rate shown.
- **Quote requests and samples:** buyers request quotes or sample orders; staff reply with a proforma invoice.
- **Terms and payment:** shipping terms such as FOB, bank transfer or letter of credit, and the documents buyers need (packing list, commercial invoice). No COD.
- **Stock allocation:** the admin splits each lot between retail and wholesale so one channel cannot sell the other's stock.
- **English-language AI agent** for inquiries and quote intake, handing over to the owner for pricing.

**Legal gate before building:** export surplus that carries a foreign brand's label can be treated as counterfeit when re-exported or advertised under that brand. Get legal advice on trademark exposure for wholesale, and keep sourcing records for every lot, before any wholesale launch.

## Release plan and development process

Each release goes through the same six steps, and the documents for R1 are finished before any code is written.

1. **PRD** (this document): what to build and why. The owner approves the scope of R1.
2. **TRD:** architecture, data model, APIs, hosting region, security and integrations. The owner reviews decisions that cost money or limit options later.
3. **Specs:** one spec per feature with acceptance criteria and test cases, starting with checkout, stock reservation, courier booking and the AI agent's guardrails.
4. **Design:** the Queen's Export design system, mobile-first page designs for the storefront, checkout and admin, and a clickable prototype.
5. **Verify:** specs and designs are checked against this PRD and the risks (stock race conditions, the COD flow, consent under the data protection law) before code starts.
6. **Build:** frontend and backend in small weekly releases to a staging site with automated tests. The owner tries each release with real products. R1 launches first to a small group of customers.

### Roadmap

Time estimates are planning figures that assume one dedicated Claude-assisted build stream and a weekly review from the owner. The TRD confirms them. Gate criteria are proposals.

| Stage | Estimate | Gate to move on |
| --- | --- | --- |
| R0 Documents and design | 2 to 3 weeks | PRD, TRD, specs and design approved by the owner |
| R1 MVP | 6 to 8 weeks | 50 real orders shipped, every COD order confirmed before dispatch, no oversold size in two weeks |
| R2 Build trust and repeat | 4 to 6 weeks | Reviews and exchanges live, AI resolving 70% or more of chats without a person |
| R3 Scale | 6 to 8 weeks, then ongoing | Steady retail operations for 3 months |
| R4 Wholesale | Planned separately after R2 | Legal advice on branded surplus received and sourcing records in place |

### Engineering standards and release notes

Every build session follows the same written standards, so quality does not depend on who or what is coding that day. They live in the project's CLAUDE.md, three skills and four agents.

- **Source of truth:** this PRD, then the TRD and one spec per feature. A scope change updates the PRD first.
- **Versions:** semantic versions, with R1 shipping as 1.x and pre-launch builds as 0.x. Each release is tagged in git.
- **Release notes:** CHANGELOG.md is updated at the end of every feature. Each release also gets a plain-English note in docs/releases with what is new for customers and for the shop team, fixes, security, actions the owner must take, known issues and how to roll back.
- **Security gate:** a release does not ship until this checklist passes: authorization and ownership checks on every route, forged payment and webhook requests rejected, no secrets in code or logs, rate limits on login, OTP, checkout and chat, admin actions logged, and a restore from backup tested.
- **Review gates:** every backend change gets a security review and every screen change gets a phone and desktop review against the brand rules, before the owner tries the release.

## Risks and open questions

COD losses, wrong chat answers and the data protection law are the three risks most likely to hurt a launch, and each has a feature in R1 that addresses it.

| Risk | Why it matters | How the plan handles it |
| --- | --- | --- |
| COD refusals and fake orders | Each refused parcel outside Dhaka costs the delivery charge and the return | Confirmation before packing, advance delivery charge outside Dhaka, risk flags, blocklist, courier success score |
| Broken size runs and irregular supply | Surplus lots rarely repeat and miss sizes | Lots and per-size stock, drop pages, only in-stock sizes can be picked |
| Overselling across channels | Website, chat and staff could sell the same last piece | One stock ledger with an atomic reservation |
| AI states a wrong price, stock or quality claim | Direct damage to trust | Read-only catalog, claims only from QC fields, suggest mode first, test suite, clear handover rules |
| Messaging policy or account restrictions | Facebook and Instagram are the main sales channels | Own website and customer list, follow Meta's responsiveness and disclosure rules, apply for the Human Agent tag |
| WhatsApp cost growth | Replies are billed per message since 1 October 2026 | Messenger first, combined replies, ad entry windows, reply caps and a cost dashboard |
| Courier API change or downtime | Dispatch stops | Courier adapters, retry queue, manual booking fallback |
| Trademark claims on foreign labels | Listings and ads can be removed | Brand-name guard, labels removed or covered, own label, sourcing records, legal advice before wholesale |
| Data protection non-compliance | Fines of 1 to 2% of annual turnover for general breaches | Consent built into checkout and chat, vendor contracts, hosting decision, lawyer review before launch |
| Scope growth | Delays the first order | R1 scope is fixed by this PRD; new ideas go to the R2 list |

**Decisions needed from the owner**

- [ ] Final name check for Queen's Export: trademark search, domain and Facebook and Instagram handles
- [ ] Delivery zones and charges, free-delivery threshold and the advance delivery charge outside Dhaka
- [ ] Exchange and return policy (see the proposal in Business rules)
- [ ] Payment gateway choice, and trade licence and business bank account readiness
- [ ] Pathao and Steadfast merchant accounts and API credentials
- [ ] WhatsApp Business number, Meta business verification and who is admin of the Facebook Page
- [ ] Who confirms orders, packs parcels and answers chats, and their working hours
- [ ] Hosting region and data residency preference (an input to the TRD)
- [ ] First catalog: number of styles, and photos and videos ready at launch
- [ ] Landed cost per piece for the first lots, prices and the margin floor
- [ ] Monthly budget for hosting, SMS, WhatsApp and AI usage
- [ ] Default site language: Bangla first or English first
