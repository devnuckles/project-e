export interface SocialOrderLinkParams {
  readonly productSlug: string;
  readonly productTitle: string;
  readonly colour: string;
  readonly size: string;
  /** Absolute product URL, included in the WhatsApp message so staff can open it straight away. */
  readonly productUrl: string;
}

/**
 * specs/social-order-buttons.md #2 — `wa.me/<digits>?text=...` pre-fills
 * WhatsApp's compose box with the product, size and a link; the customer
 * still taps send themselves, same "pre-filled, not auto-sent" meaning the
 * PRD's own wording implies for the WhatsApp checkout confirmation message.
 * Returns null when no WhatsApp number is configured — the caller hides the
 * button rather than linking to a broken chat.
 */
export function buildWhatsappOrderLink(whatsappNumber: string | null, params: SocialOrderLinkParams): string | null {
  const digits = whatsappNumber?.replace(/\D/g, "") ?? "";
  if (!digits) return null;

  const text = `Hi! I'd like to order: ${params.productTitle} (${params.colour}, size ${params.size}) — ${params.productUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * specs/social-order-buttons.md #3 — Messenger's `m.me` deep link has no
 * equivalent of WhatsApp's `text` param: the `ref` value only reaches the
 * page as a referral payload on the `postback`/`referral` webhook, invisible
 * to the customer unless a bot reads and echoes it. No such bot exists yet
 * (the AI sales agent is a separate, deferred build), so today this link
 * only opens the chat — the product/size ride along in `ref` for that future
 * bot to pick up, not as anything the customer sees pre-filled right now.
 * Returns null when no Page username is configured.
 */
export function buildMessengerOrderLink(facebookPageUsername: string | null, params: SocialOrderLinkParams): string | null {
  const username = facebookPageUsername?.trim();
  if (!username) return null;

  const ref = `order_${params.productSlug}_${params.size}`.replace(/[^a-zA-Z0-9_\-.:]/g, "").slice(0, 200);
  return `https://m.me/${encodeURIComponent(username)}?ref=${encodeURIComponent(ref)}`;
}
