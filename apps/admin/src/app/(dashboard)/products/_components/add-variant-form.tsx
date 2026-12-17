"use client";

import { useState } from "react";
import { ApiError, createAdminVariant } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { takaToPoisha, variantFormSchema, type VariantFormInput } from "@/lib/validation";
import { ErrorBanner, Field, GhostButton, PrimaryButton } from "../../_components/ui";

const EMPTY: VariantFormInput = { sku: "", size: "", colour: "", priceTaka: "", compareAtPriceTaka: "" };

export function AddVariantForm({
  accessToken,
  productId,
  onAdded,
  onCancel,
}: {
  accessToken: string;
  productId: string;
  onAdded: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<VariantFormInput>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof VariantFormInput, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof VariantFormInput>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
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
    setSubmitting(true);
    try {
      await createAdminVariant(accessToken, productId, {
        sku: parsed.data.sku,
        size: parsed.data.size,
        colour: parsed.data.colour,
        pricePoisha: takaToPoisha(parsed.data.priceTaka),
        compareAtPricePoisha: parsed.data.compareAtPriceTaka ? takaToPoisha(parsed.data.compareAtPriceTaka) : undefined,
      });
      setForm(EMPTY);
      onAdded();
    } catch (error) {
      setFormError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 border-t border-midnight/10 px-4 py-4">
      {formError ? <ErrorBanner message={formError} /> : null}
      <div className="grid gap-3 sm:grid-cols-5">
        <Field label="SKU" value={form.sku} onChange={(e) => update("sku", e.target.value)} error={fieldErrors.sku} disabled={submitting} />
        <Field label="Size" value={form.size} onChange={(e) => update("size", e.target.value)} error={fieldErrors.size} disabled={submitting} />
        <Field label="Colour" value={form.colour} onChange={(e) => update("colour", e.target.value)} error={fieldErrors.colour} disabled={submitting} />
        <Field
          label="Price (৳)"
          inputMode="decimal"
          value={form.priceTaka}
          onChange={(e) => update("priceTaka", e.target.value)}
          error={fieldErrors.priceTaka}
          disabled={submitting}
        />
        <Field
          label="Compare-at (৳)"
          inputMode="decimal"
          value={form.compareAtPriceTaka ?? ""}
          onChange={(e) => update("compareAtPriceTaka", e.target.value)}
          error={fieldErrors.compareAtPriceTaka}
          disabled={submitting}
        />
      </div>
      <div className="flex gap-2">
        <PrimaryButton type="submit" pending={submitting}>
          Add variant
        </PrimaryButton>
        <GhostButton type="button" onClick={onCancel} disabled={submitting}>
          Cancel
        </GhostButton>
      </div>
    </form>
  );
}
