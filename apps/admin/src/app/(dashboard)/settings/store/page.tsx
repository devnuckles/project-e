"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ApiError, getStoreSettings, updateStoreSettings, uploadStoreLogo, type StoreSettings } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { ErrorBanner, Field, GhostButton, LoadingState, PageHeading, Panel, PrimaryButton, TextArea } from "../../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; settings: StoreSettings };

const EMPTY_FORM = {
  storeName: "",
  tradeLicenceNumber: "",
  businessId: "",
  contactPhone: "",
  contactEmail: "",
  contactAddress: "",
  whatsappNumber: "",
  facebookPageUsername: "",
  policyTermsBn: "",
  policyTermsEn: "",
  policyPrivacyBn: "",
  policyPrivacyEn: "",
  policyReturnExchangeBn: "",
  policyReturnExchangeEn: "",
};

type FormState = typeof EMPTY_FORM;

function toFormState(settings: StoreSettings): FormState {
  return {
    storeName: settings.storeName,
    tradeLicenceNumber: settings.tradeLicenceNumber ?? "",
    businessId: settings.businessId ?? "",
    contactPhone: settings.contactPhone ?? "",
    contactEmail: settings.contactEmail ?? "",
    contactAddress: settings.contactAddress ?? "",
    whatsappNumber: settings.whatsappNumber ?? "",
    facebookPageUsername: settings.facebookPageUsername ?? "",
    policyTermsBn: settings.policyTermsBn ?? "",
    policyTermsEn: settings.policyTermsEn ?? "",
    policyPrivacyBn: settings.policyPrivacyBn ?? "",
    policyPrivacyEn: settings.policyPrivacyEn ?? "",
    policyReturnExchangeBn: settings.policyReturnExchangeBn ?? "",
    policyReturnExchangeEn: settings.policyReturnExchangeEn ?? "",
  };
}

/** specs/store-settings.md #1 — Owner/Manager, same gate pattern as settings/couriers. */
export default function StoreSettingsPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    getStoreSettings(accessToken)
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
      const settings = await updateStoreSettings(accessToken, form);
      setState({ status: "ready", settings });
      setSaved(true);
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !accessToken) return;

    setUploadingLogo(true);
    setSaveError(null);
    try {
      const dataBase64 = await fileToBase64(file);
      const settings = await uploadStoreLogo(accessToken, { filename: file.name, mimeType: file.type, dataBase64 });
      setState({ status: "ready", settings });
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.");
    } finally {
      setUploadingLogo(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Store & legal" subtitle="Store name, logo, licence and contact facts shown in the footer and on invoices." />

      {state.status === "loading" ? <LoadingState label="Loading store settings…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm font-semibold text-foreground">Owner or Manager access only</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Store settings are limited to Owner and Manager accounts. Ask one of them if you need access.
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
        <>
          <Panel>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">Logo</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {state.settings.logoUrl ? state.settings.logoUrl : "No logo uploaded yet."}
                </p>
              </div>
              <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition hover:bg-muted focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
                {uploadingLogo ? "Uploading…" : "Upload a new logo"}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={uploadingLogo}
                  onChange={handleLogoChange}
                />
              </label>
            </div>
          </Panel>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            {saveError ? <ErrorBanner message={saveError} /> : null}
            {saved ? (
              <p role="status" className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
                Saved.
              </p>
            ) : null}

            <Panel>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Store name"
                  value={form.storeName}
                  onChange={(e) => setForm((f) => ({ ...f, storeName: e.target.value }))}
                  disabled={saving}
                />
                <Field
                  label="Trade licence number"
                  value={form.tradeLicenceNumber}
                  onChange={(e) => setForm((f) => ({ ...f, tradeLicenceNumber: e.target.value }))}
                  disabled={saving}
                />
                <Field
                  label="Business ID"
                  value={form.businessId}
                  onChange={(e) => setForm((f) => ({ ...f, businessId: e.target.value }))}
                  disabled={saving}
                />
                <Field
                  label="Contact phone"
                  value={form.contactPhone}
                  onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                  disabled={saving}
                />
                <Field
                  label="Contact email"
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                  disabled={saving}
                />
                <Field
                  label="Contact address"
                  value={form.contactAddress}
                  onChange={(e) => setForm((f) => ({ ...f, contactAddress: e.target.value }))}
                  disabled={saving}
                />
              </div>
            </Panel>

            <Panel>
              <p className="mb-4 text-sm font-semibold text-foreground">Storefront order buttons</p>
              <p className="mb-4 text-xs text-muted-foreground">
                Powers the product page&apos;s &quot;Order on WhatsApp&quot; and &quot;Order on Messenger&quot;
                buttons. Leave either blank to hide that button until it&apos;s set.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="WhatsApp Business number"
                  placeholder="+8801XXXXXXXXX"
                  value={form.whatsappNumber}
                  onChange={(e) => setForm((f) => ({ ...f, whatsappNumber: e.target.value }))}
                  disabled={saving}
                />
                <Field
                  label="Facebook Page username"
                  placeholder="queensexportbd"
                  value={form.facebookPageUsername}
                  onChange={(e) => setForm((f) => ({ ...f, facebookPageUsername: e.target.value }))}
                  disabled={saving}
                />
              </div>
            </Panel>

            <Panel>
              <p className="mb-4 text-sm font-semibold text-foreground">Terms &amp; conditions</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextArea
                  label="Bangla"
                  rows={6}
                  value={form.policyTermsBn}
                  onChange={(e) => setForm((f) => ({ ...f, policyTermsBn: e.target.value }))}
                  disabled={saving}
                />
                <TextArea
                  label="English"
                  rows={6}
                  value={form.policyTermsEn}
                  onChange={(e) => setForm((f) => ({ ...f, policyTermsEn: e.target.value }))}
                  disabled={saving}
                />
              </div>
            </Panel>

            <Panel>
              <p className="mb-4 text-sm font-semibold text-foreground">Privacy policy</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextArea
                  label="Bangla"
                  rows={6}
                  value={form.policyPrivacyBn}
                  onChange={(e) => setForm((f) => ({ ...f, policyPrivacyBn: e.target.value }))}
                  disabled={saving}
                />
                <TextArea
                  label="English"
                  rows={6}
                  value={form.policyPrivacyEn}
                  onChange={(e) => setForm((f) => ({ ...f, policyPrivacyEn: e.target.value }))}
                  disabled={saving}
                />
              </div>
            </Panel>

            <Panel>
              <p className="mb-4 text-sm font-semibold text-foreground">Return &amp; exchange policy</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextArea
                  label="Bangla"
                  rows={6}
                  value={form.policyReturnExchangeBn}
                  onChange={(e) => setForm((f) => ({ ...f, policyReturnExchangeBn: e.target.value }))}
                  disabled={saving}
                />
                <TextArea
                  label="English"
                  rows={6}
                  value={form.policyReturnExchangeEn}
                  onChange={(e) => setForm((f) => ({ ...f, policyReturnExchangeEn: e.target.value }))}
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
        </>
      ) : null}
    </div>
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // "data:image/png;base64,AAAA..." — keep only the payload after the comma.
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}
