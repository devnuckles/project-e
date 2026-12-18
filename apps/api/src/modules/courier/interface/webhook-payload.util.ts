import { createHash } from "node:crypto";

/**
 * specs/courier-booking.md Edge cases: "Pathao and Steadfast have different
 * required fields/response shapes" and neither's real webhook payload
 * shape is confirmed yet ("Judgment calls locked in for this build"). This
 * tries a handful of plausible field names rather than assuming one, and
 * falls back to a stable hash of the whole payload as the dedupe key when
 * no explicit event id is present — never throws on an unexpected shape,
 * since a webhook's payload is never trusted for anything beyond "go
 * refresh this consignment" anyway (spec #9).
 */
export function extractConsignmentId(payload: Record<string, unknown>): string | null {
  const candidates = ["consignment_id", "consignmentId", "invoice_id", "invoiceId", "tracking_code", "trackingCode"];
  for (const key of candidates) {
    const value = payload[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return null;
}

export function extractEventIdOrHash(payload: Record<string, unknown>): string {
  const candidates = ["event_id", "eventId", "id", "notification_id"];
  for (const key of candidates) {
    const value = payload[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}
