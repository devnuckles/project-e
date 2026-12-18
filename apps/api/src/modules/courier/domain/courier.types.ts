/** specs/courier-booking.md "Data and API" — the only two couriers in scope for this build. */
export const COURIERS = ["pathao", "steadfast"] as const;
export type Courier = (typeof COURIERS)[number];

/**
 * Free-text status as reported by the courier's own tracking endpoint
 * (spec #8's "updates the stored status" — the PRD doesn't name a fixed
 * enum for courier-reported status, unlike `OrderStatus`, since each
 * courier has its own vocabulary — e.g. Pathao/Steadfast don't share status
 * strings). Stored and displayed as-is; never used to drive `OrderStatus`
 * transitions directly (spec #9).
 */
export type CourierTrackingStatus = string;
