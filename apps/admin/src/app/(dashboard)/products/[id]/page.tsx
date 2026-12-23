"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  getAdminProduct,
  listCategories,
  publishAdminProduct,
  unpublishAdminProduct,
  updateAdminProduct,
  type AdminProduct,
  type AdminProductImage,
  type AdminVariant,
  type Category,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { productFormSchema, type ProductFormInput } from "@/lib/validation";
import {
  CheckboxField,
  ErrorBanner,
  Field,
  GhostButton,
  LoadingState,
  PageHeading,
  PrimaryButton,
  SelectField,
  TextArea,
} from "../../_components/ui";
import { StatusBadge } from "../_components/status-badge";
import { AddVariantForm } from "../_components/add-variant-form";
import { ProductImages } from "../_components/product-images";
import { VariantRow } from "../_components/variant-row";

function toFormState(product: AdminProduct): ProductFormInput {
  return {
    slug: product.slug,
    categoryId: product.categoryId,
    titleBn: product.titleBn ?? "",
    titleEn: product.titleEn ?? "",
    descriptionBn: product.descriptionBn ?? "",
    descriptionEn: product.descriptionEn ?? "",
    fit: product.fit ?? "",
    fabricComposition: product.fabricComposition ?? "",
    fabricWeightGsm: product.fabricWeightGsm ? String(product.fabricWeightGsm) : "",
    shippingWeightGrams: product.shippingWeightGrams ? String(product.shippingWeightGrams) : "",
    careNotesBn: product.careNotesBn ?? "",
    careNotesEn: product.careNotesEn ?? "",
    qcDate: product.qcDate ? product.qcDate.slice(0, 10) : "",
    qcStitchingNotes: product.qcStitchingNotes ?? "",
    featured: product.featured ? "true" : "",
    metaTitleBn: product.metaTitleBn ?? "",
    metaTitleEn: product.metaTitleEn ?? "",
    metaDescriptionBn: product.metaDescriptionBn ?? "",
    metaDescriptionEn: product.metaDescriptionEn ?? "",
  };
}

export default function ProductDetailPage() {
  const { accessToken } = useAuth();
  const params = useParams<{ id: string }>();
  const productId = params.id;

  const [categories, setCategories] = useState<Category[]>([]);
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [variants, setVariants] = useState<AdminVariant[]>([]);
  const [images, setImages] = useState<AdminProductImage[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState<ProductFormInput | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProductFormInput, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const [addingVariant, setAddingVariant] = useState(false);

  const load = useCallback(() => {
    if (!accessToken) return;
    setLoading(true);
    setLoadError(null);
    getAdminProduct(accessToken, productId)
      .then((result) => {
        setProduct(result.product);
        setVariants(result.variants);
        setImages(result.images);
        setForm(toFormState(result.product));
      })
      .catch((error) => {
        setLoadError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
      })
      .finally(() => setLoading(false));
  }, [accessToken, productId]);

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function update<K extends keyof ProductFormInput>(key: K, value: string) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSavedAt(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!accessToken || !form) return;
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
      await updateAdminProduct(accessToken, productId, {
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
      setSavedAt(Date.now());
      load();
    } catch (error) {
      setFormError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublishToggle() {
    if (!accessToken || !product) return;
    setPublishError(null);
    setPublishing(true);
    try {
      if (product.status === "published") {
        await unpublishAdminProduct(accessToken, productId);
      } else {
        await publishAdminProduct(accessToken, productId);
      }
      load();
    } catch (error) {
      // PUBLISH_BLOCKED's message already lists the specific missing
      // requirements (specs/catalog.md #3) — shown as-is via copyForApiError.
      setPublishError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setPublishing(false);
    }
  }

  const backToProductsLinkClass =
    "inline-flex min-h-[44px] items-center rounded-lg border border-midnight/20 px-4 py-2 font-heading text-sm tracking-wide text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid";

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl">
        <LoadingState label="Loading product…" />
      </div>
    );
  }

  if (loadError || !product || !form) {
    return (
      <div className="mx-auto max-w-2xl">
        <ErrorBanner message={loadError ?? "Something went wrong, try again."} />
        <div className="mt-4">
          <Link href="/products" className={backToProductsLinkClass}>
            Back to products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <PageHeading title={product.titleEn || product.titleBn || product.slug} />
        <StatusBadge status={product.status} />
      </div>

      {publishError ? (
        <div className="mb-4">
          <ErrorBanner message={publishError} />
        </div>
      ) : null}

      <div className="mb-8 flex flex-wrap gap-3">
        <PrimaryButton type="button" pending={publishing} onClick={handlePublishToggle}>
          {product.status === "published" ? "Unpublish" : "Publish"}
        </PrimaryButton>
        <Link href="/products" className={backToProductsLinkClass}>
          Back to products
        </Link>
      </div>

      <section className="mb-10">
        <h2 className="mb-4 font-heading text-lg text-midnight">Details</h2>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {formError ? <ErrorBanner message={formError} /> : null}
          {savedAt ? <p className="text-sm text-deep-orchid">Saved.</p> : null}

          <Field
            label="URL slug"
            value={form.slug}
            onChange={(e) => update("slug", e.target.value)}
            error={fieldErrors.slug}
            hint={product.status === "published" ? "Published — unpublish first to change the slug." : undefined}
            disabled={submitting || product.status === "published"}
          />

          <SelectField
            label="Category"
            value={form.categoryId}
            onChange={(e) => update("categoryId", e.target.value)}
            error={fieldErrors.categoryId}
            disabled={submitting}
          >
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameEn || c.nameBn}
              </option>
            ))}
          </SelectField>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title (English)" value={form.titleEn} onChange={(e) => update("titleEn", e.target.value)} disabled={submitting} />
            <Field label="Title (Bangla)" value={form.titleBn} onChange={(e) => update("titleBn", e.target.value)} disabled={submitting} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextArea
              label="Description (English)"
              value={form.descriptionEn}
              onChange={(e) => update("descriptionEn", e.target.value)}
              disabled={submitting}
            />
            <TextArea
              label="Description (Bangla)"
              value={form.descriptionBn}
              onChange={(e) => update("descriptionBn", e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Fit" value={form.fit} onChange={(e) => update("fit", e.target.value)} disabled={submitting} />
            <Field
              label="Fabric composition"
              value={form.fabricComposition}
              onChange={(e) => update("fabricComposition", e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Fabric weight (gsm)"
              inputMode="numeric"
              value={form.fabricWeightGsm}
              onChange={(e) => update("fabricWeightGsm", e.target.value)}
              error={fieldErrors.fabricWeightGsm}
              disabled={submitting}
            />
            <Field label="QC date" type="date" value={form.qcDate} onChange={(e) => update("qcDate", e.target.value)} disabled={submitting} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Shipping weight (grams)"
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
              value={form.careNotesEn}
              onChange={(e) => update("careNotesEn", e.target.value)}
              disabled={submitting}
            />
            <TextArea
              label="Care notes (Bangla)"
              value={form.careNotesBn}
              onChange={(e) => update("careNotesBn", e.target.value)}
              disabled={submitting}
            />
          </div>

          <TextArea
            label="QC stitching notes"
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
                  value={form.metaTitleEn}
                  onChange={(e) => update("metaTitleEn", e.target.value)}
                  hint="Falls back to the product title when blank."
                  disabled={submitting}
                />
                <Field
                  label="Meta title (Bangla)"
                  value={form.metaTitleBn}
                  onChange={(e) => update("metaTitleBn", e.target.value)}
                  disabled={submitting}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextArea
                  label="Meta description (English)"
                  value={form.metaDescriptionEn}
                  onChange={(e) => update("metaDescriptionEn", e.target.value)}
                  hint="Falls back to the product description when blank."
                  disabled={submitting}
                />
                <TextArea
                  label="Meta description (Bangla)"
                  value={form.metaDescriptionBn}
                  onChange={(e) => update("metaDescriptionBn", e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>
          </div>

          <div>
            <PrimaryButton type="submit" pending={submitting}>
              Save changes
            </PrimaryButton>
          </div>
        </form>
      </section>

      <ProductImages accessToken={accessToken ?? ""} productId={productId} images={images} onChanged={load} />

      <section>
        <h2 className="mb-4 font-heading text-lg text-midnight">Variants</h2>
        {variants.length === 0 && !addingVariant ? (
          <p className="mb-4 text-sm text-midnight/60">
            No variants yet — a product needs at least one to publish (specs/catalog.md #3).
          </p>
        ) : null}
        <ul className="divide-y divide-midnight/10 rounded-lg border border-midnight/10">
          {variants.map((variant) => (
            <VariantRow key={variant.id} accessToken={accessToken ?? ""} variant={variant} onChanged={load} />
          ))}
          {addingVariant ? (
            <AddVariantForm
              accessToken={accessToken ?? ""}
              productId={productId}
              onAdded={() => {
                setAddingVariant(false);
                load();
              }}
              onCancel={() => setAddingVariant(false)}
            />
          ) : null}
        </ul>
        {!addingVariant ? (
          <div className="mt-4">
            <GhostButton type="button" onClick={() => setAddingVariant(true)}>
              + Add variant
            </GhostButton>
          </div>
        ) : null}
      </section>
    </div>
  );
}
