"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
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
  BUTTON_CLASSES,
  Breadcrumb,
  CheckboxField,
  ErrorBanner,
  Field,
  GhostButton,
  LinkButton,
  LoadingState,
  Panel,
  PrimaryButton,
  SelectField,
  StickyActionBar,
  Tabs,
  TextArea,
  useToast,
} from "../../_components/ui";
import { StatusBadge } from "../_components/status-badge";
import { AddVariantForm } from "../_components/add-variant-form";
import { ProductImages } from "../_components/product-images";
import { VariantRow } from "../_components/variant-row";

type TabKey = "details" | "images" | "variants" | "seo";

const SEO_FIELDS: readonly (keyof ProductFormInput)[] = ["metaTitleBn", "metaTitleEn", "metaDescriptionBn", "metaDescriptionEn"];
const CRUMBS = [{ label: "Products", href: "/products" }] as const;
const LEAVE_MESSAGE = "You have unsaved changes. Leave without saving?";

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

function sameForm(a: ProductFormInput | null, b: ProductFormInput | null): boolean {
  if (!a || !b) return a === b;
  return (Object.keys(a) as (keyof ProductFormInput)[]).every((key) => a[key] === b[key]);
}

/**
 * Warns before leaving with unsaved edits: the browser prompt on reload/close,
 * and a confirm on in-app link clicks (the App Router has no route-change
 * event to hook, so this intercepts anchor clicks in the capture phase).
 */
function useUnsavedChangesGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      if (anchor.origin !== window.location.origin || anchor.pathname === window.location.pathname) return;
      if (!window.confirm(LEAVE_MESSAGE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
}

export default function ProductDetailPage() {
  const { accessToken } = useAuth();
  const params = useParams<{ id: string }>();
  const productId = params.id;

  const [tab, setTab] = useState<TabKey>("details");
  const [categories, setCategories] = useState<Category[]>([]);
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [variants, setVariants] = useState<AdminVariant[]>([]);
  const [images, setImages] = useState<AdminProductImage[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState<ProductFormInput | null>(null);
  const [baseline, setBaseline] = useState<ProductFormInput | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProductFormInput, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const [addingVariant, setAddingVariant] = useState(false);
  const [toast, showToast] = useToast();

  const dirty = !sameForm(form, baseline);
  useUnsavedChangesGuard(dirty);

  // Image/variant edits reload the product too; keep any unsaved form edits
  // rather than overwriting them with the server copy.
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const load = useCallback(
    (options: { resetForm?: boolean } = {}) => {
      if (!accessToken) return;
      setLoading(true);
      setLoadError(null);
      getAdminProduct(accessToken, productId)
        .then((result) => {
          setProduct(result.product);
          setVariants(result.variants);
          setImages(result.images);
          const fresh = toFormState(result.product);
          setBaseline(fresh);
          if (options.resetForm || !dirtyRef.current) setForm(fresh);
        })
        .catch((error) => {
          setLoadError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
        })
        .finally(() => setLoading(false));
    },
    [accessToken, productId]
  );

  const reload = useCallback(() => load(), [load]);

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    load({ resetForm: true });
  }, [load]);

  function update<K extends keyof ProductFormInput>(key: K, value: string) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function handleSubmit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!accessToken || !form) return;
    setFormError(null);

    const parsed = productFormSchema.safeParse(form);
    if (!parsed.success) {
      const errors = Object.fromEntries(
        Object.entries(parsed.error.flatten().fieldErrors).map(([k, v]) => [k, v?.[0]])
      ) as Partial<Record<keyof ProductFormInput, string>>;
      setFieldErrors(errors);
      const keys = Object.keys(errors) as (keyof ProductFormInput)[];
      setTab(keys.length > 0 && keys.every((k) => SEO_FIELDS.includes(k)) ? "seo" : "details");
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
      // Mark clean straight away so the guard doesn't fire while reloading.
      setBaseline(form);
      showToast("Product saved");
      load({ resetForm: true });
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
        showToast("Product unpublished");
      } else {
        await publishAdminProduct(accessToken, productId);
        showToast("Product published");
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

  if (loading && !product) {
    return (
      <div>
        <Breadcrumb items={CRUMBS} />
        <LoadingState label="Loading product…" rows={6} />
      </div>
    );
  }

  if (!product || !form) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Breadcrumb items={CRUMBS} />
        <ErrorBanner message={loadError ?? "Something went wrong, try again."} />
        <LinkButton href="/products" variant="secondary">
          Back to products
        </LinkButton>
      </div>
    );
  }

  const title = product.titleEn || product.titleBn || product.slug;
  const activeVariants = variants.filter((v) => v.active).length;
  const detailsHaveErrors = Object.keys(fieldErrors).some((k) => !SEO_FIELDS.includes(k as keyof ProductFormInput));
  const seoHasErrors = Object.keys(fieldErrors).some((k) => SEO_FIELDS.includes(k as keyof ProductFormInput));
  const errorDot = <span className="h-1.5 w-1.5 rounded-full bg-destructive" aria-label="has errors" />;
  const countBadge = (n: number) => (
    <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground">{n}</span>
  );
  const formTab = tab === "details" || tab === "seo";

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-6">
      {toast}
      <div>
        <Breadcrumb items={CRUMBS} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h1 className="min-w-0 break-words font-heading text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
            <StatusBadge status={product.status} />
          </div>
          <button
            type="button"
            className={product.status === "published" ? BUTTON_CLASSES.secondary : BUTTON_CLASSES.primary}
            disabled={publishing}
            onClick={handlePublishToggle}
          >
            {publishing ? "Please wait…" : product.status === "published" ? "Unpublish" : "Publish"}
          </button>
        </div>
      </div>

      {publishError ? <ErrorBanner message={publishError} /> : null}
      {loadError ? <ErrorBanner message={loadError} /> : null}

      <Tabs<TabKey>
        label="Product sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "details", label: "Details", badge: detailsHaveErrors ? errorDot : undefined },
          { value: "images", label: "Images", badge: countBadge(images.length) },
          { value: "variants", label: "Variants", badge: countBadge(activeVariants) },
          { value: "seo", label: "SEO", badge: seoHasErrors ? errorDot : undefined },
        ]}
      />

      <form id="product-form" onSubmit={handleSubmit} noValidate className={formTab ? "flex flex-col gap-6" : "hidden"}>
        {formError ? <ErrorBanner message={formError} /> : null}

        <div className={tab === "details" ? "flex flex-col gap-6" : "hidden"}>
          <Panel title="Basics">
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Title (English)"
                  value={form.titleEn}
                  onChange={(e) => update("titleEn", e.target.value)}
                  disabled={submitting}
                />
                <Field
                  label="Title (Bangla)"
                  value={form.titleBn}
                  onChange={(e) => update("titleBn", e.target.value)}
                  disabled={submitting}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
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
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextArea
                  label="Description (English)"
                  rows={5}
                  value={form.descriptionEn}
                  onChange={(e) => update("descriptionEn", e.target.value)}
                  disabled={submitting}
                />
                <TextArea
                  label="Description (Bangla)"
                  rows={5}
                  value={form.descriptionBn}
                  onChange={(e) => update("descriptionBn", e.target.value)}
                  disabled={submitting}
                />
              </div>
              <CheckboxField
                label="Bestseller"
                hint="Set this only when real sales back it up, never as a guess."
                checked={form.featured === "true"}
                onChange={(e) => update("featured", e.target.checked ? "true" : "")}
                disabled={submitting}
              />
            </div>
          </Panel>

          <Panel title="Fabric and fit">
            <div className="flex flex-col gap-4">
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
                <Field
                  label="Shipping weight (grams)"
                  inputMode="numeric"
                  value={form.shippingWeightGrams}
                  onChange={(e) => update("shippingWeightGrams", e.target.value)}
                  error={fieldErrors.shippingWeightGrams}
                  hint="Used for per-kg delivery charges. Leave blank to use the store default."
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
            </div>
          </Panel>

          <Panel title="Quality check">
            <div className="grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
              <Field
                label="QC date"
                type="date"
                value={form.qcDate}
                onChange={(e) => update("qcDate", e.target.value)}
                disabled={submitting}
              />
              <TextArea
                label="QC stitching notes"
                value={form.qcStitchingNotes}
                onChange={(e) => update("qcStitchingNotes", e.target.value)}
                disabled={submitting}
              />
            </div>
          </Panel>
        </div>

        <div className={tab === "seo" ? "" : "hidden"}>
          <Panel title="Search and social preview" description="Leave blank to fall back to the product title and description.">
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Meta title (English)"
                  value={form.metaTitleEn}
                  onChange={(e) => update("metaTitleEn", e.target.value)}
                  error={fieldErrors.metaTitleEn}
                  disabled={submitting}
                />
                <Field
                  label="Meta title (Bangla)"
                  value={form.metaTitleBn}
                  onChange={(e) => update("metaTitleBn", e.target.value)}
                  error={fieldErrors.metaTitleBn}
                  disabled={submitting}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextArea
                  label="Meta description (English)"
                  value={form.metaDescriptionEn}
                  onChange={(e) => update("metaDescriptionEn", e.target.value)}
                  error={fieldErrors.metaDescriptionEn}
                  disabled={submitting}
                />
                <TextArea
                  label="Meta description (Bangla)"
                  value={form.metaDescriptionBn}
                  onChange={(e) => update("metaDescriptionBn", e.target.value)}
                  error={fieldErrors.metaDescriptionBn}
                  disabled={submitting}
                />
              </div>
            </div>
          </Panel>
        </div>
      </form>

      {tab === "images" ? (
        <ProductImages accessToken={accessToken ?? ""} productId={productId} images={images} onChanged={reload} />
      ) : null}

      {tab === "variants" ? (
        <Panel
          title="Variants"
          description="Each size and colour is its own variant with its own SKU, price and stock."
          actions={
            !addingVariant ? (
              <GhostButton type="button" onClick={() => setAddingVariant(true)}>
                Add variant
              </GhostButton>
            ) : undefined
          }
          flush
        >
          {variants.length === 0 && !addingVariant ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">
              No variants yet. A product needs at least one variant before it can be published.
            </p>
          ) : null}
          <ul className="divide-y divide-border">
            {variants.map((variant) => (
              <VariantRow key={variant.id} accessToken={accessToken ?? ""} variant={variant} onChanged={reload} />
            ))}
            {addingVariant ? (
              <AddVariantForm
                accessToken={accessToken ?? ""}
                productId={productId}
                onAdded={() => {
                  setAddingVariant(false);
                  reload();
                }}
                onCancel={() => setAddingVariant(false)}
              />
            ) : null}
          </ul>
        </Panel>
      ) : null}

      {formTab || dirty ? (
        <StickyActionBar
          message={
            dirty ? (
              <span className="font-medium text-foreground">Unsaved changes</span>
            ) : (
              "All changes saved"
            )
          }
        >
          {dirty ? (
            <GhostButton
              type="button"
              disabled={submitting}
              onClick={() => {
                setForm(baseline);
                setFieldErrors({});
              }}
            >
              Discard
            </GhostButton>
          ) : null}
          <PrimaryButton type="submit" form="product-form" pending={submitting} disabled={!dirty}>
            Save changes
          </PrimaryButton>
        </StickyActionBar>
      ) : null}
    </div>
  );
}
