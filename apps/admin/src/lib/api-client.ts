// Thin fetch wrapper for apps/api's Identity module (specs/auth.md). Every
// call includes credentials so the httpOnly refresh-token + csrf_token
// cookies round-trip, and every error is normalised to `ApiError` so callers
// can switch on `code` (see ./api-errors for the copy mapping) instead of
// parsing response bodies themselves.
//
// Kept local to apps/admin on purpose — this is not shared with apps/web or
// apps/api.

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type ErrorBody = { message?: string; code?: string };

const HTTP_NO_CONTENT = 204;

function readCsrfCookie(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
  } catch {
    // Network failure (API unreachable, CORS, offline, etc.) — never leak
    // the underlying error to the UI.
    throw new ApiError(0, "Network request failed");
  }

  if (response.status === HTTP_NO_CONTENT) {
    return undefined as T;
  }

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const errorBody = (body ?? {}) as ErrorBody;
    throw new ApiError(response.status, errorBody.message ?? "Request failed", errorBody.code);
  }

  return body as T;
}

function post<T>(path: string, body?: unknown, extraHeaders?: Record<string, string>): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: extraHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function authHeader(accessToken: string): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}` };
}

// --- Step 1: password check --------------------------------------------
export type StaffLoginResult =
  | { status: "session_issued"; accessToken: string }
  | { status: "requires_totp_code"; pendingLoginToken: string }
  | { status: "requires_totp_setup"; pendingLoginToken: string };

export function staffLogin(identifier: string, password: string): Promise<StaffLoginResult> {
  return post<StaffLoginResult>("/auth/staff/login", { identifier, password });
}

// --- Step 2: TOTP (or backup code) check --------------------------------
export type TotpLoginResult = { accessToken: string; mustReenrollTotp: boolean };

export function staffLoginTotp(pendingLoginToken: string, code: string): Promise<TotpLoginResult> {
  return post<TotpLoginResult>("/auth/staff/login/totp", { pendingLoginToken, code });
}

// --- First-time enrollment (no session yet) -----------------------------
export type TotpEnrollmentMaterial = { otpauthUri: string; backupCodes: string[] };

export function totpSetupStart(pendingLoginToken: string): Promise<TotpEnrollmentMaterial> {
  return post<TotpEnrollmentMaterial>("/auth/staff/totp/setup/start", { pendingLoginToken });
}

export function totpSetupConfirm(pendingLoginToken: string, code: string): Promise<TotpLoginResult> {
  return post<TotpLoginResult>("/auth/staff/totp/setup/confirm", { pendingLoginToken, code });
}

// --- Re-enrollment for an already-authenticated account ------------------
export function totpEnroll(accessToken: string): Promise<TotpEnrollmentMaterial> {
  return post<TotpEnrollmentMaterial>("/auth/staff/totp/enroll", undefined, authHeader(accessToken));
}

export function totpConfirm(accessToken: string, code: string): Promise<void> {
  return post<void>("/auth/staff/totp/confirm", { code }, authHeader(accessToken));
}

// --- Session lifecycle ----------------------------------------------------
export function refreshSession(): Promise<{ accessToken: string }> {
  return post<{ accessToken: string }>("/auth/refresh", undefined, { "x-csrf-token": readCsrfCookie() });
}

export function logoutSession(): Promise<void> {
  return post<void>("/auth/logout", undefined, { "x-csrf-token": readCsrfCookie() });
}
