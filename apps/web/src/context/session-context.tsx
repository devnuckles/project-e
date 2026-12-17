"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/api-client";

type SessionStatus = "loading" | "authenticated" | "unauthenticated";

interface SessionContextValue {
  status: SessionStatus;
  /** In memory only, never persisted (no localStorage/sessionStorage) — lost on reload by design. */
  accessToken: string | null;
  signIn: (accessToken: string) => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

/**
 * Wraps the app, attempting a silent `/auth/refresh` on load to restore a
 * session from the httpOnly refresh-token cookie (the access token itself
 * never survives a reload). A 401/403 here just means "no session" — treated
 * the same as any other failure.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [status, setStatus] = useState<SessionStatus>("loading");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const result = await apiFetch<{ accessToken: string }>("/auth/refresh", {
          method: "POST",
          withCsrf: true,
        });
        if (!cancelled) {
          setAccessToken(result.accessToken);
          setStatus("authenticated");
        }
      } catch {
        if (!cancelled) {
          setAccessToken(null);
          setStatus("unauthenticated");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback((token: string) => {
    setAccessToken(token);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST", withCsrf: true });
    } catch {
      // Best-effort: still clear client-side state even if the request failed.
    } finally {
      setAccessToken(null);
      setStatus("unauthenticated");
    }
  }, []);

  const value = useMemo(
    () => ({ status, accessToken, signIn, signOut }),
    [status, accessToken, signIn, signOut]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return ctx;
}
