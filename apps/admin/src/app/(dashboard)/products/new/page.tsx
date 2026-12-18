"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { ApiError, createAdminProduct, listCategories, type Category } from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { productFormSchema, type ProductFormInput } from "@/lib/validation";
import { CheckboxField, ErrorBanner, Field, Panel, PrimaryButton, SelectField, TextArea } from "../../_components/ui";

const EMPTY: Record<keyof ProductFormInput, string> = {
  slug: "",
  categoryId: "",
  titleBn: "",
  titleEn: "",
  descriptionBn: "",
  descriptionEn: "",
  fit: "",
  fabricComposition: "",
  fabricWeightGsm: "",
  shippingWeightGrams: "",
  careNotesBn: "",
  careNotesEn: "",
  qcDate: "",
  qcStitchingNotes: "",
  featured: "",
  metaTitleBn: "",
  metaTitleEn: "",
  metaDescriptionBn: "",
  metaDescriptionEn: "",
};

export default function NewProductPage() {
  const { accessToken } = useAuth();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [categoriesError, setCategoriesError] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProductFormInput, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategoriesError(true));
  }, []);

  function update<K extends keyof ProductFormInput>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!accessToken) return;
    setFormError(null);

    const parsed = productFormSchema.safeParse(form);
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors(
        Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v?.[0]])) as Partial<
          Record<keyof ProductFormInput, string>
        >
      );
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const data = parsed.data;
      const created = await createAdminProduct(accessToken, {
        slug: data.slug,
        categoryId: data.categoryId,
        titleBn: data.titleBn || undefined,
        titleEn: data.titleEn || undefined,
        descriptionBn: data.descriptionBn || undefined,
        descriptionEn: data.descriptionEn || undefined,
        fit: data.fit || undefined,
        fabricComposition: data.fabricComposition || undefined,
        fabricWeightGsm: data.fabricWeightGsm ? Number(data.fabricWeightGsm) : undefined,
        shippingWeightGrams: data.shippingWeightGrams ? Number(data.shippingWeightGrams) : undefined,
        careNotesBn: data.careNotesBn || undefined,
        careNotesEn: data.careNotesEn || undefined,
        qcDate: data.qcDate || undefined,
        qcStitchingNotes: data.qcStitchingNotes || undefined,
        featured: data.featured === "true",
        metaTitleBn: data.metaTitleBn || undefined,
        metaTitleEn: data.metaTitleEn || undefined,
        metaDescriptionBn: data.metaDescriptionBn || undefined,
        metaDescriptionEn: data.metaDescriptionEn || undefined,
      });
      router.push(`/products/${created.id}`);
    } catch (error) {
      setFormError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Panel>
        <div className="flex flex-col gap-6">
          <div>
            <h1 className="font-heading text-xl text-midnight">New product</h1>
            <p className="mt-1 text-sm text-midnight/70">
              Starts as a draft. Add variants and publish once it&apos;s complete.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            {formError ? <ErrorBanner message={formError} /> : null}

            <Field
              label="URL slug"
              name="slug"
              value={form.slug}
              onChange={(e) => update("slug", e.target.value)}
              error={fieldErrors.slug}
              hint="Lowercase letters, numbers and hyphens, e.g. straight-leg-jeans."
              disabled={submitting}
            />

            {categoriesError ? (
              <ErrorBanner message="Couldn't load categories. Refresh the page and try again." />
            ) : (
              <SelectField
                label="Category"
                name="categoryId"
                value={form.categoryId}
                onChange={(e) => update("categoryId", e.target.value)}
                error={fieldErrors.categoryId}
                disabled={submitting || !categories}
              >
                <option value="">{categories ? "Choose a category" : "Loading…"}</option>
                {categories?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameEn || c.nameBn}
                  </option>
                ))}
              </SelectField>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title (English)" name="titleEn" value={form.titleEn} onChange={(e) => update("titleEn", e.target.value)} disabled={submitting} />
              <Field label="Title (Bangla)" name="titleBn" value={form.titleBn} onChange={(e) => update("titleBn", e.target.value)} disabled={submitting} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextArea
                label="Description (English)"
                name="descriptionEn"
                value={form.descriptionEn}
                onChange={(e) => update("descriptionEn", e.target.value)}
                disabled={submitting}
              />
              <TextArea
                label="Description (Bangla)"
                name="descriptionBn"
                value={form.descriptionBn}
                onChange={(e) => update("descriptionBn", e.target.value)}
                disabled={submitting}
              />
            </div>

            <p className="text-xs text-midnight/50">
              Both languages are required before this product can be published — see specs/catalog.md #3. It&apos;s
              fine to leave them blank for now and fill them in later.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fit" name="fit" value={form.fit} onChange={(e) => update("fit", e.target.value)} disabled={submitting} />
              <Field
                label="Fabric composition"
                name="fabricComposition"
                value={form.fabricComposition}
                onChange={(e) => update("fabricComposition", e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Fabric weight (gsm)"
                name="fabricWeightGsm"
                inputMode="numeric"
                value={form.fabricWeightGsm}
                onChange={(e) => update("fabricWeightGsm", e.target.value)}
                error={fieldErrors.fabricWeightGsm}
                disabled={submitting}
              />
              <Field
                label="QC date"
                name="qcDate"
                type="date"
                value={form.qcDate}
                onChange={(e) => update("qcDate", e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Shipping weight (grams)"
                name="shippingWeightGrams"
                inputMode="numeric"
                value={form.shippingWeightGrams}
                onChange={(e) => update("shippingWeightGrams", e.target.value)}
                error={fieldErrors.shippingWeightGrams}
                hint="Used to calculate per-kg delivery charges. Leave blank to use the store default."
                disabled={submitting}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextArea
                label="Care notes (English)"
                name="careNotesEn"
                value={form.careNotesEn}
                onChange={(e) => update("careNotesEn", e.target.value)}
                disabled={submitting}
              />
              <TextArea
                label="Care notes (Bangla)"
                name="careNotesBn"
                value={form.careNotesBn}
                onChange={(e) => update("careNotesBn", e.target.value)}
                disabled={submitting}
              />
            </div>

            <TextArea
              label="QC stitching notes"
              name="qcStitchingNotes"
              value={form.qcStitchingNotes}
              onChange={(e) => update("qcStitchingNotes", e.target.value)}
              disabled={submitting}
            />

            <CheckboxField
              label="Bestseller"
              hint="specs/merchandising.md #1 — set this only when real sales back it up, never a guess."
              checked={form.featured === "true"}
              onChange={(e) => update("featured", e.target.checked ? "true" : "")}
              disabled={submitting}
            />

            <div className="border-t border-midnight/10 pt-4">
              <h3 className="mb-3 font-heading text-sm uppercase tracking-wide text-midnight/70">
                Search &amp; social preview
              </h3>
              <div className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Meta title (English)"
                    name="metaTitleEn"
                    value={form.metaTitleEn}
                    onChange={(e) => update("metaTitleEn", e.target.value)}
                    hint="Falls back to the product title when blank."
                    disabled={submitting}
                  />
                  <Field
                    label="Meta title (Bangla)"
                    name="metaTitleBn"
                    value={form.metaTitleBn}
                    onChange={(e) => update("metaTitleBn", e.target.value)}
                    disabled={submitting}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextArea
                    label="Meta description (English)"
                    name="metaDescriptionEn"
                    value={form.metaDescriptionEn}
                    onChange={(e) => update("metaDescriptionEn", e.target.value)}
                    hint="Falls back to the product description when blank."
                    disabled={submitting}
                  />
                  <TextArea
                    label="Meta description (Bangla)"
                    name="metaDescriptionBn"
                    value={form.metaDescriptionBn}
                    onChange={(e) => update("metaDescriptionBn", e.target.value)}
                    disabled={submitting}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <PrimaryButton type="submit" pending={submitting}>
                Create draft
              </PrimaryButton>
              <Link
                href="/products"
                aria-disabled={submitting}
                tabIndex={submitting ? -1 : undefined}
                className={`inline-flex min-h-[44px] items-center rounded-lg border border-midnight/20 px-4 py-2 font-heading text-sm tracking-wide text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
                  submitting ? "pointer-events-none opacity-50" : ""
                }`}
              >
                Cancel
              </Link>
            </div>
          </form>
        </div>
      </Panel>
    </div>
  );
}
