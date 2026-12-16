import { randomBytes } from "node:crypto";
import type { Response } from "express";
import { CSRF_COOKIE } from "./guards/csrf.guard";

export const REFRESH_TOKEN_COOKIE = "refresh_token";

/** specs/auth.md #3, #11: refresh token httpOnly+Secure+SameSite=Lax; CSRF cookie is readable by JS on purpose. */
export function setSessionCookies(res: Response, refreshToken: string, refreshTokenExpiresAt: Date): void {
  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    expires: refreshTokenExpiresAt,
    path: "/auth",
  });
  res.cookie(CSRF_COOKIE, randomBytes(32).toString("base64url"), {
    httpOnly: false,
    secure: true,
    sameSite: "lax",
    expires: refreshTokenExpiresAt,
    path: "/",
  });
}

export function clearSessionCookies(res: Response): void {
  res.clearCookie(REFRESH_TOKEN_COOKIE, { path: "/auth" });
  res.clearCookie(CSRF_COOKIE, { path: "/" });
}
