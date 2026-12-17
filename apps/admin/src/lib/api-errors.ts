// Machine-readable error `code`s the API returns (see POST /auth/staff/login
// and friends in apps/api's identity module) mapped to on-brand, user-facing
// copy. Never show a raw server message/stack to the user — anything we
// don't recognise here falls back to a generic message.
export const ERROR_COPY: Record<string, string> = {
  INVALID_CREDENTIALS: "That email/phone or password isn't right.",
  ACCOUNT_LOCKED: "Too many attempts — try again in a few minutes.",
  INVALID_TOTP_CODE: "That code didn't work — check your authenticator app and try again.",
  // Treated like a wrong code in the UI per the spec, but the copy nudges
  // the user to restart since the pending-login reference itself is dead.
  INVALID_PENDING_LOGIN: "Your login session expired — please start again.",
};

export const GENERIC_ERROR_MESSAGE = "Something went wrong, try again.";

export function copyForErrorCode(code: string | undefined): string {
  if (!code) return GENERIC_ERROR_MESSAGE;
  return ERROR_COPY[code] ?? GENERIC_ERROR_MESSAGE;
}
