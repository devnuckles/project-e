import { apiFetch } from "./api-client";

/**
 * POST /auth/captcha/challenge (specs/auth.md, Owner-toggleable via the
 * `auth.login_captcha` flag). `enabled: false` means the flag is off —
 * don't render anything, and don't send captchaChallengeId/captchaAnswer on
 * the next request either; the API accepts it without them in that case.
 */
export type CaptchaChallenge =
  | { enabled: false }
  | { enabled: true; challengeId: string; digits: string };

export function fetchCaptchaChallenge(): Promise<CaptchaChallenge> {
  return apiFetch<CaptchaChallenge>("/auth/captcha/challenge", { method: "POST" });
}
