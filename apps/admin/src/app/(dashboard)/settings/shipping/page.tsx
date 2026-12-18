"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ApiError, getShippingSettings, updateShippingSettings } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { ErrorBanner, Field, GhostButton, LoadingState, Panel, PageHeading, PrimaryButton } from "../../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; freeShippingThresholdTaka: string };

/**
 * specs/checkout.md #5a's single store-wide free-shipping threshold. Same
 * Owner/Manager gate (403-on-GET) as settings/couriers and
 * settings/delivery-zones. An empty field means "no threshold" (null) —
 * cleared explicitly, not accidentally left at 0.
 */
export default function ShippingSettingsPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const reload = useCallback(() => setReloadToken((t) => t + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    getShippingSettings(accessToken)
      .then((settings) => {
        if (!cancelled) {
          setState({
            status: "ready",
            freeShippingThresholdTaka:
              settings.freeShippingThresholdPoisha !== null ? String(settings.freeShippingThresholdPoisha / 100) : "",
          });
        }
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

  async function handleSave() {
    if (!accessToken || state.status !== "ready") return;
    const raw = state.freeShippingThresholdTaka.trim();
    if (raw !== "" && (Number.isNaN(Number(raw)) || Number(raw) < 0)) {
      setSaveError("Enter a valid Taka amount, or leave it blank to disable free shipping.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateShippingSettings(
        accessToken,
        raw === "" ? null : Math.round(Number(raw) * 100)
      );
      setState({
        status: "ready",
        freeShippingThresholdTaka:
          updated.freeShippingThresholdPoisha !== null ? String(updated.freeShippingThresholdPoisha / 100) : "",
      });
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Shipping settings"
        subtitle="A store-wide subtotal that, once met, overrides any zone's delivery charge to free."
      />

      {state.status === "loading" ? <LoadingState label="Loading shipping settings…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-2xl border-l-4 border-violet bg-white p-6 shadow-sm">
          <p className="font-heading text-sm text-midnight">Owner or Manager access only</p>
          <p className="mt-1 text-sm text-midnight/70">
            Shipping settings are limited to Owner and Manager accounts. Ask one of them if you need access.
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

      {state.status === "ready" ? (
        <Panel>
          <div className="flex flex-col gap-4 sm:max-w-sm">
            {saveError ? <ErrorBanner message={saveError} /> : null}
            <Field
              label="Free shipping threshold (Taka)"
              value={state.freeShippingThresholdTaka}
              onChange={(e) =>
                setState({ status: "ready", freeShippingThresholdTaka: e.target.value })
              }
              placeholder="e.g. 2000"
              hint="Orders with a subtotal at or above this amount get free delivery, regardless of zone. Leave blank to disable."
              inputMode="decimal"
            />
            <PrimaryButton type="button" pending={saving} onClick={handleSave}>
              Save
            </PrimaryButton>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
