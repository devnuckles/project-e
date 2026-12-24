"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ApiError, getTrackingSettings, updateTrackingSettings, type TrackingSettings } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import {
  CheckboxField,
  ErrorBanner,
  Field,
  GhostButton,
  InfoBanner,
  LoadingState,
  PageHeading,
  Panel,
  PrimaryButton,
} from "../../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; settings: TrackingSettings };

const EMPTY_FORM = { metaPixelId: "", ga4MeasurementId: "", trackingEnabled: false };
type FormState = typeof EMPTY_FORM;

function toFormState(settings: TrackingSettings): FormState {
  return {
    metaPixelId: settings.metaPixelId ?? "",
    ga4MeasurementId: settings.ga4MeasurementId ?? "",
    trackingEnabled: settings.trackingEnabled,
  };
}

/** PRD "Settings → Tracking (R1)" — Owner/Manager, same gate pattern as settings/store. */
export default function TrackingSettingsPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    getTrackingSettings(accessToken)
      .then((settings) => {
        if (cancelled) return;
        setState({ status: "ready", settings });
        setForm(toFormState(settings));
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

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const settings = await updateTrackingSettings(accessToken, {
        metaPixelId: form.metaPixelId.trim() || null,
        ga4MeasurementId: form.ga4MeasurementId.trim() || null,
        trackingEnabled: form.trackingEnabled,
      });
      setState({ status: "ready", settings });
      setSaved(true);
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Tracking"
        subtitle="Meta Pixel and Google Analytics 4 ids for the storefront. The server-side Conversions API access token is set under Settings → Payments, couriers & marketing credentials (Owner only)."
      />

      {state.status === "loading" ? <LoadingState label="Loading tracking settings…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-2xl border-l-4 border-violet bg-white p-6 shadow-sm">
          <p className="font-heading text-sm text-midnight">Owner or Manager access only</p>
          <p className="mt-1 text-sm text-midnight/70">
            Tracking settings are limited to Owner and Manager accounts. Ask one of them if you need access.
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
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
          {saveError ? <ErrorBanner message={saveError} /> : null}
          {saved ? (
            <p role="status" className="rounded-lg border-l-4 border-violet bg-petal px-4 py-3 text-sm text-midnight">
              Saved.
            </p>
          ) : null}

          <InfoBanner message="Saving ids here does not yet add any script to the storefront — that step is still pending a cookie-consent banner so tracking only ever fires with a visitor's consent. The Conversions API access token is set separately under Payments, couriers & marketing credentials." />

          <Panel>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Meta Pixel ID"
                placeholder="1234567890123456"
                value={form.metaPixelId}
                onChange={(e) => setForm((f) => ({ ...f, metaPixelId: e.target.value }))}
                disabled={saving}
              />
              <Field
                label="GA4 measurement ID"
                placeholder="G-XXXXXXXXXX"
                value={form.ga4MeasurementId}
                onChange={(e) => setForm((f) => ({ ...f, ga4MeasurementId: e.target.value }))}
                disabled={saving}
              />
            </div>
            <div className="mt-4">
              <CheckboxField
                label="Tracking enabled"
                hint="Once the storefront wiring exists, this is the switch that turns it on or off."
                checked={form.trackingEnabled}
                onChange={(e) => setForm((f) => ({ ...f, trackingEnabled: e.target.checked }))}
                disabled={saving}
              />
            </div>
          </Panel>

          <div>
            <PrimaryButton type="submit" pending={saving}>
              Save changes
            </PrimaryButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}
