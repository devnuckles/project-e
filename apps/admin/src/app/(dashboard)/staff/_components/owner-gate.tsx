"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, listStaffAccounts, type StaffAccount } from "@/lib/api-client";
import { copyForErrorCode, GENERIC_ERROR_MESSAGE } from "@/lib/api-errors";
import { useAuth } from "@/lib/auth-context";

export type OwnerGateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; accounts: StaffAccount[] };

// useAuth() exposes only the access token, not decoded role claims (by
// design — see the task brief: "don't bother decoding the JWT client-side
// for this"). The simplest correct gate is to just attempt the one
// Owner-only call every staff-management screen needs anyway and treat a
// 403 as "not an Owner" — no separate "am I an owner" endpoint exists.
export function useOwnerGate() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<OwnerGateState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    listStaffAccounts(accessToken)
      .then((accounts) => {
        if (!cancelled) setState({ status: "ready", accounts });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForErrorCode(error.code) : GENERIC_ERROR_MESSAGE,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const updateAccount = useCallback((updated: StaffAccount) => {
    setState((prev) =>
      prev.status === "ready"
        ? { status: "ready", accounts: prev.accounts.map((account) => (account.id === updated.id ? updated : account)) }
        : prev
    );
  }, []);

  return { state, reload, updateAccount };
}
