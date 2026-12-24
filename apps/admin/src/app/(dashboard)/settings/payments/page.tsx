"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  clearPaymentCredential,
  listPaymentCredentials,
  setPaymentCredential,
  type CredentialProvider,
  type PaymentCredential,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { DangerButton, ErrorBanner, Field, GhostButton, LoadingState, PageHeading, Panel, PrimaryButton } from "../../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; credentials: PaymentCredential[] };

const PROVIDER_LABEL: Record<CredentialProvider, string> = {
  sslcommerz: "SSLCommerz",
  sms: "SMS provider",
  pathao: "Pathao",
  steadfast: "Steadfast",
  meta: "Meta (Conversions API)",
};

const PROVIDER_ORDER: CredentialProvider[] = ["sslcommerz", "sms", "pathao", "steadfast", "meta"];

/**
 * specs/store-settings.md #5-11 — Owner only. A saved value never round-trips
 * back here: only isSet/maskedValue ever render. Typing a new value and
 * saving is the only way to change it; an empty field is never submitted as
 * "clear" — clearing has its own explicit button.
 */
export default function PaymentCredentialsPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    listPaymentCredentials(accessToken)
      .then((credentials) => {
        if (!cancelled) setState({ status: "ready", credentials });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadToken]);

  async function handleSave(key: string) {
    if (!accessToken) return;
    const value = drafts[key]?.trim() ?? "";
    if (!value) {
      setRowError((prev) => ({ ...prev, [key]: "Enter a value to save, or leave it blank and skip saving." }));
      return;
    }
    setBusyKey(key);
    setRowError((prev) => ({ ...prev, [key]: "" }));
    try {
      await setPaymentCredential(accessToken, key, value);
      setDrafts((prev) => ({ ...prev, [key]: "" }));
      reload();
    } catch (error) {
      setRowError((prev) => ({
        ...prev,
        [key]: error instanceof ApiError ? copyForApiError(error, "paymentCredentials") : "Something went wrong, try again.",
      }));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClear(key: string) {
    if (!accessToken) return;
    setBusyKey(key);
    setRowError((prev) => ({ ...prev, [key]: "" }));
    try {
      await clearPaymentCredential(accessToken, key);
      reload();
    } catch (error) {
      setRowError((prev) => ({
        ...prev,
        [key]: error instanceof ApiError ? copyForApiError(error, "paymentCredentials") : "Something went wrong, try again.",
      }));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Payments, couriers & marketing credentials"
        subtitle="Gateway, courier and marketing API credentials, Owner only. A saved value never shows again — only when it was last changed."
      />

      {state.status === "loading" ? <LoadingState label="Loading credentials…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-2xl border-l-4 border-violet bg-white p-6 shadow-sm">
          <p className="font-heading text-sm text-midnight">Owner access only</p>
          <p className="mt-1 text-sm text-midnight/70">
            Payment and courier credentials are limited to Owner accounts. Ask an Owner if you need access.
          </p>
        </div>
      ) : null}

      {state.status === "error" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={state.message} />
          <GhostButton type="button" onClick={reload}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {state.status === "ready"
        ? PROVIDER_ORDER.map((provider) => {
            const entries = state.credentials.filter((c) => c.provider === provider);
            if (entries.length === 0) return null;
            return (
              <Panel key={provider}>
                <p className="mb-4 font-heading text-sm text-midnight">{PROVIDER_LABEL[provider]}</p>
                <div className="flex flex-col gap-5">
                  {entries.map((credential) => (
                    <div key={credential.key} className="flex flex-col gap-2 border-t border-midnight/10 pt-4 first:border-t-0 first:pt-0">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-heading text-sm text-midnight">{credential.label}</p>
                          <p className="text-xs text-midnight/60">{credential.description}</p>
                        </div>
                        <p className="text-xs text-midnight/50">
                          {credential.isSet
                            ? `Set — ${credential.maskedValue}${
                                credential.updatedAt ? ` — last changed ${new Date(credential.updatedAt).toLocaleString()}` : ""
                              }`
                            : "Not set"}
                        </p>
                      </div>

                      {rowError[credential.key] ? <ErrorBanner message={rowError[credential.key]!} /> : null}

                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                          <Field
                            label="New value"
                            type="password"
                            placeholder={credential.isSet ? "Leave blank to keep the existing value" : "Enter a value"}
                            value={drafts[credential.key] ?? ""}
                            onChange={(e) => setDrafts((prev) => ({ ...prev, [credential.key]: e.target.value }))}
                            disabled={busyKey === credential.key}
                          />
                        </div>
                        <div className="flex gap-2">
                          <PrimaryButton
                            type="button"
                            pending={busyKey === credential.key}
                            onClick={() => handleSave(credential.key)}
                          >
                            Save
                          </PrimaryButton>
                          {credential.isSet ? (
                            <DangerButton
                              type="button"
                              disabled={busyKey === credential.key}
                              onClick={() => handleClear(credential.key)}
                            >
                              Clear
                            </DangerButton>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            );
          })
        : null}
    </div>
  );
}
