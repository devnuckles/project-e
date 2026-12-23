export const STAFF_ROLES = [
  "owner",
  "manager",
  "order_desk",
  "packer",
  "support",
  "content_editor",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export type SubjectType = "staff" | "customer";

export interface SessionTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: Date;
}
