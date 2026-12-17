"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { logoutSession, refreshSession } from "./api-client";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  status: AuthStatus;
  /** In-memory only — never persisted, lost on reload by design (see specs/auth.md). */
  accessToken: string | null;
  /** Call once a login/enrollment flow has produced a fresh access token. */
  setSession: (accessToken: string) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const ranRef = useRef(false);

  useEffect(() => {
    // StrictMode-safe: this must only run once per app load (it's a single
    // silent-restore attempt, not a polling loop).
    if (ranRef.current) return;
    ranRef.current = true;

    refreshSession()
      .then((result) => {
        setAccessToken(result.accessToken);
        setStatus("authenticated");
      })
      .catch(() => {
        setAccessToken(null);
        setStatus("unauthenticated");
      });
  }, []);

  const setSession = useCallback((token: string) => {
    setAccessToken(token);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutSession();
    } catch {
      // Best-effort: even if the network call fails, drop the in-memory
      // token so the UI still treats the session as gone.
    } finally {
      setAccessToken(null);
      setStatus("unauthenticated");
    }
  }, []);

  return (
    <AuthContext.Provider value={{ status, accessToken, setSession, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
