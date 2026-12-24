"use client";

import { useState } from "react";
import {
  ApiError,
  deleteAdminBanner,
  updateAdminBanner,
  type Banner,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { bannerFormSchema, type BannerFormInput } from "@/lib/validation";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { Icon } from "../../_components/icons";
import { DangerButton, ErrorBanner, Field, GhostButton, PrimaryButton, StatusPill, IconButton } from "../../_components/ui";

// datetime-local inputs want "YYYY-MM-DDTHH:mm" (no timezone, no seconds) —
// this slices an ISO string down to that shape for the edit form's defaults.
function toLocalInputValue(iso: string | null): string {
  return iso ? iso.slice(0, 16) : "";
}

function toIsoOrUndefined(local: string | undefined): string | undefined {
  if (!local) return undefined;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** specs/merchandising.md #7: whether this banner is live *right now*, computed client-side for a quick glance — the server read (`GET /content/banners/active`) is still the real source of truth for the storefront. */
function isLiveNow(banner: Banner): boolean {
  const now = Date.now();
  if (!banner.active) return false;
  if (banner.startsAt && now < new Date(banner.startsAt).getTime()) return false;
  if (banner.endsAt && now > new Date(banner.endsAt).getTime()) return false;
  return true;
}

export function BannerRow({
  accessToken,
  banner,
  isFirst,
  isLast,
  onChanged,
  onMove,
}: {
  accessToken: string;
  banner: Banner;
  isFirst: boolean;
  isLast: boolean;
  onChanged: () => void;
  onMove: (direction: "up" | "down") => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<BannerFormInput>({
    mediaUrl: banner.mediaUrl,
    altText: banner.altText ?? "",
    headline: banner.headline,
    linkTarget: banner.linkTarget,
    startsAt: toLocalInputValue(banner.startsAt),
    endsAt: toLocalInputValue(banner.endsAt),
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof BannerFormInput, string>>>({});
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function update<K extends keyof BannerFormInput>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleToggleActive() {
    setRowError(null);
    setPending(true);
    try {
      await updateAdminBanner(accessToken, banner.id, { active: !banner.active });
      onChanged();
    } catch (error) {
      setRowError(error instanceof ApiError ? copyForApiError(error, "banners") : "Something went wrong, try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setRowError(null);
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
    setPending(true);
    try {
      await updateAdminBanner(accessToken, banner.id, {
        mediaUrl: parsed.data.mediaUrl,
        altText: parsed.data.altText || undefined,
        headline: parsed.data.headline,
        linkTarget: parsed.data.linkTarget,
        startsAt: toIsoOrUndefined(parsed.data.startsAt),
        endsAt: toIsoOrUndefined(parsed.data.endsAt),
      });
      setEditing(false);
      onChanged();
    } catch (error) {
      setRowError(error instanceof ApiError ? copyForApiError(error, "banners") : "Something went wrong, try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    setRowError(null);
    setPending(true);
    try {
      await deleteAdminBanner(accessToken, banner.id);
      setConfirmingDelete(false);
      onChanged();
    } catch (error) {
      setRowError(error instanceof ApiError ? copyForApiError(error, "banners") : "Something went wrong, try again.");
    } finally {
      setPending(false);
    }
  }

  if (editing) {
    return (
      <li className="flex flex-col gap-3 px-4 py-4">
        {rowError ? <ErrorBanner message={rowError} /> : null}
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <Field
            label="Media URL"
            value={form.mediaUrl}
            onChange={(e) => update("mediaUrl", e.target.value)}
            error={fieldErrors.mediaUrl}
            hint="Paste an image URL. Direct uploads are coming soon."
            disabled={pending}
          />
          <Field
            label="Alt text"
            value={form.altText ?? ""}
            onChange={(e) => update("altText", e.target.value)}
            disabled={pending}
          />
          <Field
            label="Headline"
            value={form.headline}
            onChange={(e) => update("headline", e.target.value)}
            error={fieldErrors.headline}
            disabled={pending}
          />
          <Field
            label="Link target"
            value={form.linkTarget}
            onChange={(e) => update("linkTarget", e.target.value)}
            error={fieldErrors.linkTarget}
            hint="e.g. /products?category=jeans"
            disabled={pending}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Starts"
              type="datetime-local"
              value={form.startsAt ?? ""}
              onChange={(e) => update("startsAt", e.target.value)}
              hint="Blank = starts immediately"
              disabled={pending}
            />
            <Field
              label="Ends"
              type="datetime-local"
              value={form.endsAt ?? ""}
              onChange={(e) => update("endsAt", e.target.value)}
              hint="Blank = never ends"
              disabled={pending}
            />
          </div>
          <div className="flex gap-2">
            <PrimaryButton type="submit" pending={pending}>
              Save
            </PrimaryButton>
            <GhostButton type="button" onClick={() => setEditing(false)} disabled={pending}>
              Cancel
            </GhostButton>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      {rowError ? <ErrorBanner message={rowError} /> : null}
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{banner.headline}</p>
        <p className="truncate text-xs text-muted-foreground">
          → {banner.linkTarget}
          {banner.startsAt || banner.endsAt ? (
            <span>
              {" "}
              · {banner.startsAt ? new Date(banner.startsAt).toLocaleString() : "always"}
              {" – "}
              {banner.endsAt ? new Date(banner.endsAt).toLocaleString() : "no end"}
            </span>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <StatusPill on={isLiveNow(banner)} onLabel="Live now" offLabel={banner.active ? "Scheduled" : "Off"} />
        <IconButton label="Move up" onClick={() => onMove("up")} disabled={pending || isFirst}>
          <Icon name="chevronDown" className="h-4 w-4 rotate-180" />
        </IconButton>
        <IconButton label="Move down" onClick={() => onMove("down")} disabled={pending || isLast}>
          <Icon name="chevronDown" className="h-4 w-4" />
        </IconButton>
        <GhostButton type="button" onClick={handleToggleActive} disabled={pending}>
          {banner.active ? "Turn off" : "Turn on"}
        </GhostButton>
        <GhostButton type="button" onClick={() => setEditing(true)} disabled={pending}>
          Edit
        </GhostButton>
        <DangerButton type="button" onClick={() => setConfirmingDelete(true)} disabled={pending}>
          Delete
        </DangerButton>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title={`Delete banner "${banner.headline}"?`}
        description="It will be removed from the home page immediately. This can't be undone."
        confirmLabel="Delete banner"
        destructive
        pending={pending}
        error={rowError}
        onConfirm={handleDelete}
        onClose={() => setConfirmingDelete(false)}
      />
    </li>
  );
}
