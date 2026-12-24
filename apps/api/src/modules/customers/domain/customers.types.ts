/** PRD "Customers → Blocklist (R1)": "phone numbers with a reason; orders from them are flagged automatically." */
export interface BlocklistedPhone {
  readonly id: string;
  /** Normalized to +8801XXXXXXXXX — see ./phone.ts. */
  readonly phone: string;
  readonly reason: string;
  readonly createdBy: string;
  readonly createdAt: Date;
}
