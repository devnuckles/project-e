"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  ApiError,
  totpConfirm,
  totpEnroll,
  totpSetupConfirm,
  totpSetupStart,
  type TotpEnrollmentMaterial,
} from "@/lib/api-client";
import { copyForErrorCode } from "@/lib/api-errors";
import { totpConfirmCodeSchema } from "@/lib/validation";
import { ErrorBanner, Field, GhostButton, InfoBanner, LoginShell, PrimaryButton } from "./form-elements";

export type EnrollMode =
  | { kind: "first-time"; pendingLoginToken: string }
  | { kind: "reenroll"; accessToken: string };

// Shared QR + backup-codes + confirm screen for both first-time enrollment
// (no session yet, mandatory-2FA role) and forced re-enrollment after a
// backup-code login (already authenticated, server 403s everything else
// until this completes). The two differ only in which endpoints they call.
export function TotpEnroll({
  mode,
  noticeMessage,
  onSuccess,
  onExpired,
}: {
  mode: EnrollMode;
  noticeMessage?: string;
  onSuccess: (accessToken: string) => void;
  onExpired: () => void;
}) {
  const [material, setMaterial] = useState<TotpEnrollmentMaterial | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const copyTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const result =
          mode.kind === "first-time"
            ? await totpSetupStart(mode.pendingLoginToken)
            : await totpEnroll(mode.accessToken);
        if (cancelled) return;
        setMaterial(result);
        // Render the otpauth:// URI into a QR code entirely client-side —
        // this secret never leaves the browser beyond the original API call.
        const dataUrl = await QRCode.toDataURL(result.otpauthUri, { margin: 1, width: 240 });
        if (!cancelled) setQrDataUrl(dataUrl);
      } catch (error) {
        if (cancelled) return;
        if (mode.kind === "first-time" && error instanceof ApiError && error.code === "INVALID_PENDING_LOGIN") {
          onExpired();
          return;
        }
        const code2 = error instanceof ApiError ? error.code : undefined;
        setLoadError(copyForErrorCode(code2));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
    // mode is stable for the lifetime of this screen (keyed by step in the
    // parent), onExpired is stable from useCallback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    return () => {
      if (copyTimeout.current) clearTimeout(copyTimeout.current);
    };
  }, []);

  async function handleCopy() {
    if (!material) return;
    try {
      await navigator.clipboard.writeText(material.backupCodes.join("\n"));
      setCopied(true);
      copyTimeout.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API can be unavailable (permissions, non-HTTPS context);
      // the codes are still visible on screen to copy by hand.
    }
  }

  async function handleConfirm(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = totpConfirmCodeSchema.safeParse({ code });
    if (!parsed.success) {
      setFieldError(parsed.error.flatten().fieldErrors.code?.[0]);
      return;
    }
    setFieldError(undefined);
    setConfirming(true);
    try {
      if (mode.kind === "first-time") {
        const result = await totpSetupConfirm(mode.pendingLoginToken, parsed.data.code);
        onSuccess(result.accessToken);
      } else {
        await totpConfirm(mode.accessToken, parsed.data.code);
        onSuccess(mode.accessToken);
      }
    } catch (error) {
      if (mode.kind === "first-time" && error instanceof ApiError && error.code === "INVALID_PENDING_LOGIN") {
        onExpired();
        return;
      }
      const code2 = error instanceof ApiError ? error.code : undefined;
      setFormError(copyForErrorCode(code2));
    } finally {
      setConfirming(false);
    }
  }

  return (
    <LoginShell>
      <div className="mb-6 text-center">
        <h1 className="font-heading text-xl text-midnight">Set up your authenticator</h1>
      </div>
      <div className="flex flex-col gap-4">
        {noticeMessage ? <InfoBanner message={noticeMessage} /> : null}

        {loading ? <p className="text-center text-sm text-midnight/70">Preparing your setup…</p> : null}

        {loadError ? (
          <div className="flex flex-col gap-3">
            <ErrorBanner message={loadError} />
          </div>
        ) : null}

        {material && qrDataUrl ? (
          <>
            <p className="text-sm text-midnight/70">
              Scan this QR code with your authenticator app (Google Authenticator, Authy, 1Password, etc.).
            </p>
            <div className="flex justify-center rounded-lg border border-midnight/10 bg-petal p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- locally generated data URL, not a next/image-eligible remote asset */}
              <img src={qrDataUrl} width={240} height={240} alt="Scan this QR code with your authenticator app" />
            </div>

            <div className="rounded-lg border-l-4 border-deep-orchid bg-petal px-4 py-3 text-left text-sm text-midnight">
              <p className="font-heading text-xs uppercase tracking-wide text-deep-orchid">Save these now</p>
              <p className="mt-1">
                Each backup code works once, if you lose access to your authenticator app. We will not show them
                again.
              </p>
            </div>

            <ul className="grid grid-cols-2 gap-2 font-mono text-sm tracking-wide text-midnight">
              {material.backupCodes.map((backupCode) => (
                <li key={backupCode} className="rounded bg-petal px-3 py-2 text-center">
                  {backupCode}
                </li>
              ))}
            </ul>
            <GhostButton type="button" onClick={handleCopy}>
              {copied ? "Copied" : "Copy codes"}
            </GhostButton>

            <form onSubmit={handleConfirm} noValidate className="flex flex-col gap-4 border-t border-midnight/10 pt-4">
              {formError ? <ErrorBanner message={formError} /> : null}
              <Field
                label="Confirm with a code from the app"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                error={fieldError}
                disabled={confirming}
              />
              <PrimaryButton type="submit" pending={confirming}>
                Confirm and continue
              </PrimaryButton>
            </form>
          </>
        ) : null}
      </div>
    </LoginShell>
  );
}
