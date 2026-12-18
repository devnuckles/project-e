"use client";

import { useState } from "react";
import { ApiError, createAdminBanner } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { bannerFormSchema, type BannerFormInput } from "@/lib/validation";
import { ErrorBanner, Field, GhostButton, PrimaryButton } from "../../_components/ui";

const EMPTY: BannerFormInput = { mediaUrl: "", altText: "", headline: "", linkTarget: "", startsAt: "", endsAt: "" };

function toIsoOrUndefined(local: string | undefined): string | undefined {
  if (!local) return undefined;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function AddBannerForm({
  accessToken,
  nextSortOrder,
  onAdded,
  onCancel,
}: {
  accessToken: string;
  nextSortOrder: number;
  onAdded: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<BannerFormInput>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof BannerFormInput, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof BannerFormInput>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = bannerFormSchema.safeParse(form);
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors(
        Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v?.[0]])) as Partial<
          Record<keyof BannerFormInput, string>
        >
      );
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await createAdminBanner(accessToken, {
        mediaUrl: parsed.data.mediaUrl,
        altText: parsed.data.altText || undefined,
        headline: parsed.data.headline,
        linkTarget: parsed.data.linkTarget,
        startsAt: toIsoOrUndefined(parsed.data.startsAt),
        endsAt: toIsoOrUndefined(parsed.data.endsAt),
        sortOrder: nextSortOrder,
      });
      setForm(EMPTY);
      onAdded();
    } catch (error) {
      setFormError(error instanceof ApiError ? copyForApiError(error, "banners") : "Something went wrong, try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 border-t border-midnight/10 px-4 py-4">
      {formError ? <ErrorBanner message={formError} /> : null}
      <Field
        label="Media URL"
        value={form.mediaUrl}
        onChange={(e) => update("mediaUrl", e.target.value)}
        error={fieldErrors.mediaUrl}
        hint="Object storage isn't wired up yet (specs/merchandising.md #8) — paste a URL for now."
        disabled={submitting}
      />
      <Field
        label="Alt text"
        value={form.altText ?? ""}
        onChange={(e) => update("altText", e.target.value)}
        disabled={submitting}
      />
      <Field
        label="Headline"
        value={form.headline}
        onChange={(e) => update("headline", e.target.value)}
        error={fieldErrors.headline}
        disabled={submitting}
      />
      <Field
        label="Link target"
        value={form.linkTarget}
        onChange={(e) => update("linkTarget", e.target.value)}
        error={fieldErrors.linkTarget}
        hint="e.g. /products?category=jeans"
        disabled={submitting}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Starts"
          type="datetime-local"
          value={form.startsAt ?? ""}
          onChange={(e) => update("startsAt", e.target.value)}
          hint="Blank = starts immediately"
          disabled={submitting}
        />
        <Field
          label="Ends"
          type="datetime-local"
          value={form.endsAt ?? ""}
          onChange={(e) => update("endsAt", e.target.value)}
          hint="Blank = never ends"
          disabled={submitting}
        />
      </div>
      <div className="flex gap-2">
        <PrimaryButton type="submit" pending={submitting}>
          Add banner
        </PrimaryButton>
        <GhostButton type="button" onClick={onCancel} disabled={submitting}>
          Cancel
        </GhostButton>
      </div>
    </form>
  );
}
