// Small fetch wrapper for apps/web only. Attaches credentials so the
// httpOnly refresh-token cookie travels on cross-origin requests in dev
// (web on :3000, api on :4000 — see apps/api/.env.example CORS_ALLOWED_ORIGINS),
// and parses the API's {statusCode, message, code} error shape.
// Do not import this from apps/admin or apps/api — it is local to apps/web.

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const CSRF_COOKIE_NAME = "csrf_token";
const CSRF_HEADER_NAME = "x-csrf-token";

interface ApiErrorBody {
  statusCode?: number;
  message?: string;
  code?: string;
}

/**
 * Thrown for both network failures (status 0, code "NETWORK_ERROR") and
 * non-2xx API responses. `code` is the server's machine-readable error code
 * (e.g. "RATE_LIMITED", "INVALID_OTP_CODE") when present — map it to
 * customer-facing copy with lib/error-messages.ts rather than showing
 * `message`, which is meant for logs/devs, not shoppers.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match?.[1] !== undefined ? decodeURIComponent(match[1]) : null;
}

/** Reads the readable (non-httpOnly) csrf_token cookie set alongside the refresh cookie. */
export function getCsrfToken(): string | null {
  return readCookie(CSRF_COOKIE_NAME);
}

interface ApiFetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Set for the cookie-based endpoints per the API's double-submit CSRF check (/auth/refresh, /auth/logout). */
  withCsrf?: boolean;
  accessToken?: string | null;
  /** Extra request headers (e.g. checkout's required `Idempotency-Key`) merged in after the ones above. */
  headers?: Record<string, string>;
}

export async function apiFetch<T = undefined>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { method = "GET", body, withCsrf = false, accessToken, headers: extraHeaders } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (withCsrf) {
    const csrfToken = getCsrfToken();
    if (csrfToken) headers[CSRF_HEADER_NAME] = csrfToken;
  }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (extraHeaders) Object.assign(headers, extraHeaders);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: "include",
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Could not reach the server.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const raw = await response.text();
  let data: unknown;
  try {
    data = raw ? JSON.parse(raw) : undefined;
  } catch {
    data = undefined;
  }

  if (!response.ok) {
    const errorBody = (data ?? {}) as ApiErrorBody;
    throw new ApiError(response.status, errorBody.code, errorBody.message ?? "Request failed.");
  }

  return data as T;
}
