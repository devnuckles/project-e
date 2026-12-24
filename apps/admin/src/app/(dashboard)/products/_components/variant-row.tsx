"use client";

import { useState } from "react";
import { formatTaka } from "@queens-export/shared";
import { ApiError, deactivateAdminVariant, updateAdminVariant, type AdminVariant } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { takaToPoisha, variantFormSchema, type VariantFormInput } from "@/lib/validation";
import { DangerButton, ErrorBanner, Field, GhostButton, PrimaryButton } from "../../_components/ui";

export function VariantRow({
  accessToken,
  variant,
  onChanged,
}: {
  accessToken: string;
  variant: AdminVariant;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<VariantFormInput>({
    sku: variant.sku,
    size: variant.size,
    colour: variant.colour,
    priceTaka: String(variant.pricePoisha / 100),
    compareAtPriceTaka: variant.compareAtPricePoisha ? String(variant.compareAtPricePoisha / 100) : "",
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof VariantFormInput, string>>>({});
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function update<K extends keyof VariantFormInput>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setRowError(null);
    const parsed = variantFormSchema.safeParse(form);
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors(
        Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v?.[0]])) as Partial<
          Record<keyof VariantFormInput, string>
        >
      );
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      await updateAdminVariant(accessToken, variant.id, {
        sku: parsed.data.sku,
        size: parsed.data.size,
        colour: parsed.data.colour,
        pricePoisha: takaToPoisha(parsed.data.priceTaka),
        compareAtPricePoisha: parsed.data.compareAtPriceTaka ? takaToPoisha(parsed.data.compareAtPriceTaka) : undefined,
      });
      setEditing(false);
      onChanged();
    } catch (error) {
      setRowError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleDeactivate() {
    setRowError(null);
    setPending(true);
    try {
      await deactivateAdminVariant(accessToken, variant.id);
      onChanged();
    } catch (error) {
      setRowError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setPending(false);
    }
  }

  if (editing) {
    return (
      <li className="flex flex-col gap-3 px-4 py-4">
        {rowError ? <ErrorBanner message={rowError} /> : null}
        <form onSubmit={handleSave} className="grid gap-3 sm:grid-cols-5">
          <Field label="SKU" value={form.sku} onChange={(e) => update("sku", e.target.value)} error={fieldErrors.sku} disabled={pending} />
          <Field label="Size" value={form.size} onChange={(e) => update("size", e.target.value)} error={fieldErrors.size} disabled={pending} />
          <Field label="Colour" value={form.colour} onChange={(e) => update("colour", e.target.value)} error={fieldErrors.colour} disabled={pending} />
          <Field
            label="Price (৳)"
            inputMode="decimal"
            value={form.priceTaka}
            onChange={(e) => update("priceTaka", e.target.value)}
            error={fieldErrors.priceTaka}
            disabled={pending}
          />
          <Field
            label="Compare-at (৳)"
            inputMode="decimal"
            value={form.compareAtPriceTaka ?? ""}
            onChange={(e) => update("compareAtPriceTaka", e.target.value)}
            error={fieldErrors.compareAtPriceTaka}
            disabled={pending}
          />
          <div className="flex gap-2 sm:col-span-5">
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
        <p className="text-sm font-semibold text-foreground">
          {variant.size} · {variant.colour}{" "}
          {!variant.active ? <span className="text-xs font-normal text-muted-foreground">(deactivated)</span> : null}
        </p>
        <p className="text-xs tabular-nums text-muted-foreground">
          SKU {variant.sku} · {formatTaka(variant.pricePoisha)}
          {variant.compareAtPricePoisha ? (
            <span className="text-muted-foreground"> (was {formatTaka(variant.compareAtPricePoisha)})</span>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <GhostButton type="button" onClick={() => setEditing(true)} disabled={pending}>
          Edit
        </GhostButton>
        {variant.active ? (
          <DangerButton type="button" onClick={handleDeactivate} disabled={pending}>
            Deactivate
          </DangerButton>
        ) : null}
      </div>
    </li>
  );
}
