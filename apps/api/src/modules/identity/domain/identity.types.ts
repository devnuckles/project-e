export const STAFF_ROLES = [
  "owner",
  "manager",
  "order_desk",
  "packer",
  "support",
  "content_editor",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

/** PRD: "two-factor authentication required for the owner and manager." */
export const ROLES_WITH_MANDATORY_TOTP: readonly StaffRole[] = ["owner", "manager"];

export type SubjectType = "staff" | "customer";

export interface SessionTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: Date;
}
