"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  COUPON_SCOPES,
  COUPON_TYPES,
  type AdminCoupon,
  type AdminProduct,
  type Category,
  type CouponScope,
  type CouponType,
  type CreateCouponInput,
  createCoupon,
  listAdminProducts,
  listCategories,
  listCoupons,
  updateCoupon,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import {
  EmptyState,
  ErrorBanner,
  Field,
  GhostButton,
  LoadingState,
  Panel,
  PageHeading,
  PrimaryButton,
  SelectField,
  StatusPill,
} from "../../_components/ui";

const TYPE_LABEL: Record<CouponType, string> = { percent: "Percent off", fixed: "Fixed amount off" };
const SCOPE_LABEL: Record<CouponScope, string> = { all: "Whole order", category: "Specific categories", product: "Specific products" };

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; coupons: AdminCoupon[]; categories: Category[]; products: AdminProduct[] };

type FormState = {
  code: string;
  type: CouponType;
  value: string;
  minOrderTaka: string;
  maxUsesTotal: string;
  maxUsesPerCustomer: string;
  validFrom: string;
  validUntil: string;
  scope: CouponScope;
  scopeIds: string[];
  active: boolean;
};

const EMPTY_FORM: FormState = {
  code: "",
  type: "percent",
  value: "",
  minOrderTaka: "",
  maxUsesTotal: "",
  maxUsesPerCustomer: "",
  validFrom: "",
  validUntil: "",
  scope: "all",
  scopeIds: [],
  active: true,
};

function toFormState(coupon: AdminCoupon): FormState {
  return {
    code: coupon.code,
    type: coupon.type,
    value: String(coupon.value),
    minOrderTaka: coupon.minOrderPoisha !== null ? String(coupon.minOrderPoisha / 100) : "",
    maxUsesTotal: coupon.maxUsesTotal !== null ? String(coupon.maxUsesTotal) : "",
    maxUsesPerCustomer: coupon.maxUsesPerCustomer !== null ? String(coupon.maxUsesPerCustomer) : "",
    validFrom: coupon.validFrom ? coupon.validFrom.slice(0, 10) : "",
    validUntil: coupon.validUntil ? coupon.validUntil.slice(0, 10) : "",
    scope: coupon.scope,
    scopeIds: [...coupon.scopeIds],
    active: coupon.active,
  };
}

function validate(form: FormState): string | null {
  if (!form.code.trim()) return "Enter a coupon code.";
  const value = Number(form.value);
  if (form.value.trim() === "" || Number.isNaN(value)) return "Enter a value.";
  if (form.type === "percent" && (value < 1 || value > 100 || !Number.isInteger(value))) {
    return "A percent coupon's value must be a whole number from 1 to 100.";
  }
  if (form.type === "fixed" && value <= 0) return "A fixed coupon's value must be a positive Taka amount.";
  if (form.scope !== "all" && form.scopeIds.length === 0) {
    return `Choose at least one ${form.scope} for this coupon's scope.`;
  }
  return null;
}

function toInput(form: FormState): CreateCouponInput {
  return {
    code: form.code.trim(),
    type: form.type,
    value: form.type === "fixed" ? Math.round(Number(form.value) * 100) : Math.round(Number(form.value)),
    minOrderPoisha: form.minOrderTaka.trim() === "" ? undefined : Math.round(Number(form.minOrderTaka) * 100),
    maxUsesTotal: form.maxUsesTotal.trim() === "" ? undefined : Number(form.maxUsesTotal),
    maxUsesPerCustomer: form.maxUsesPerCustomer.trim() === "" ? undefined : Number(form.maxUsesPerCustomer),
    validFrom: form.validFrom.trim() === "" ? undefined : new Date(form.validFrom).toISOString(),
    validUntil: form.validUntil.trim() === "" ? undefined : new Date(form.validUntil).toISOString(),
    scope: form.scope,
    scopeIds: form.scope === "all" ? [] : form.scopeIds,
  };
}

/**
 * specs/coupons.md "Data and API" — list with live usage count, create/edit,
 * no DELETE (active toggle instead). Same Owner/Manager gate (403-on-GET) as
 * the other new settings pages this feature added.
 */
export default function CouponsPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FormState>(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const reload = useCallback(() => setReloadToken((t) => t + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    Promise.all([listCoupons(accessToken), listCategories(), listAdminProducts(accessToken)])
      .then(([coupons, categories, products]) => {
        if (!cancelled) setState({ status: "ready", coupons, categories, products });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForApiError(error, "coupons") : "Something went wrong, try again.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadToken]);

  async function handleCreate() {
    if (!accessToken) return;
    const message = validate(createForm);
    if (message) {
      setSaveError(message);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const coupon = await createCoupon(accessToken, toInput(createForm));
      setState((prev) => (prev.status === "ready" ? { ...prev, coupons: [...prev.coupons, coupon] } : prev));
      setCreateForm(EMPTY_FORM);
      setCreating(false);
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error, "coupons") : "Something went wrong, try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(id: string) {
    if (!accessToken) return;
    const message = validate(editForm);
    if (message) {
      setSaveError(message);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateCoupon(accessToken, id, { ...toInput(editForm), active: editForm.active });
      setState((prev) =>
        prev.status === "ready" ? { ...prev, coupons: prev.coupons.map((c) => (c.id === id ? updated : c)) } : prev
      );
      setEditingId(null);
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error, "coupons") : "Something went wrong, try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(coupon: AdminCoupon) {
    if (!accessToken) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateCoupon(accessToken, coupon.id, { active: !coupon.active });
      setState((prev) =>
        prev.status === "ready" ? { ...prev, coupons: prev.coupons.map((c) => (c.id === coupon.id ? updated : c)) } : prev
      );
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error, "coupons") : "Something went wrong, try again.");
    } finally {
      setSaving(false);
    }
  }

  function renderForm(
    form: FormState,
    setForm: (updater: (prev: FormState) => FormState) => void,
    categories: Category[],
    products: AdminProduct[]
  ) {
    const scopeOptions = form.scope === "category" ? categories.map((c) => ({ id: c.id, label: c.nameEn || c.nameBn })) : form.scope === "product" ? products.map((p) => ({ id: p.id, label: p.titleEn || p.titleBn || p.slug })) : [];
    return (
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Code" value={form.code} onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))} placeholder="e.g. SAVE10" />
          <SelectField label="Type" value={form.type} onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value as CouponType }))}>
            {COUPON_TYPES.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABEL[type]}
              </option>
            ))}
          </SelectField>
          <Field
            label={form.type === "percent" ? "Value (%)" : "Value (Taka)"}
            value={form.value}
            onChange={(e) => setForm((prev) => ({ ...prev, value: e.target.value }))}
            inputMode="decimal"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field
            label="Minimum order (Taka, optional)"
            value={form.minOrderTaka}
            onChange={(e) => setForm((prev) => ({ ...prev, minOrderTaka: e.target.value }))}
            inputMode="decimal"
          />
          <Field
            label="Max total uses (optional)"
            value={form.maxUsesTotal}
            onChange={(e) => setForm((prev) => ({ ...prev, maxUsesTotal: e.target.value }))}
            inputMode="numeric"
          />
          <Field
            label="Max uses per customer (optional)"
            value={form.maxUsesPerCustomer}
            onChange={(e) => setForm((prev) => ({ ...prev, maxUsesPerCustomer: e.target.value }))}
            inputMode="numeric"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field
            label="Valid from (optional)"
            type="date"
            value={form.validFrom}
            onChange={(e) => setForm((prev) => ({ ...prev, validFrom: e.target.value }))}
          />
          <Field
            label="Valid until (optional)"
            type="date"
            value={form.validUntil}
            onChange={(e) => setForm((prev) => ({ ...prev, validUntil: e.target.value }))}
          />
          <SelectField
            label="Applies to"
            value={form.scope}
            onChange={(e) => setForm((prev) => ({ ...prev, scope: e.target.value as CouponScope, scopeIds: [] }))}
          >
            {COUPON_SCOPES.map((scope) => (
              <option key={scope} value={scope}>
                {SCOPE_LABEL[scope]}
              </option>
            ))}
          </SelectField>
        </div>
        {form.scope !== "all" ? (
          <label className="flex flex-col gap-1.5 text-left">
            <span className="font-heading text-xs uppercase tracking-wide text-midnight/70">
              {form.scope === "category" ? "Categories" : "Products"} this coupon applies to
            </span>
            <select
              multiple
              value={form.scopeIds}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, scopeIds: Array.from(e.target.selectedOptions).map((o) => o.value) }))
              }
              className="min-h-[120px] rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40"
            >
              {scopeOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="flex items-center gap-2 text-sm text-midnight">
          <input
            type="checkbox"
            className="h-5 w-5 shrink-0 accent-deep-orchid"
            checked={form.active}
            onChange={(e) => setForm((prev) => ({ ...prev, active: e.target.checked }))}
          />
          Active
        </label>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Coupons" subtitle="Discount codes customers can apply at checkout — no delete, only deactivate." />

      {state.status === "loading" ? <LoadingState label="Loading coupons…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-2xl border-l-4 border-violet bg-white p-6 shadow-sm">
          <p className="font-heading text-sm text-midnight">Owner or Manager access only</p>
          <p className="mt-1 text-sm text-midnight/70">
            Coupons are limited to Owner and Manager accounts. Ask one of them if you need access.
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
          {saveError ? <ErrorBanner message={saveError} /> : null}

          {state.coupons.length === 0 ? (
            <EmptyState title="No coupons yet" message="Create one below." />
          ) : (
            <ul className="flex flex-col gap-3">
              {state.coupons.map((coupon) => (
                <li key={coupon.id} className="rounded-2xl bg-white p-4 shadow-sm">
                  {editingId === coupon.id ? (
                    <div className="flex flex-col gap-3">
                      {renderForm(editForm, setEditForm, state.categories, state.products)}
                      <div className="flex gap-3">
                        <PrimaryButton type="button" pending={saving} onClick={() => handleUpdate(coupon.id)}>
                          Save
                        </PrimaryButton>
                        <GhostButton type="button" onClick={() => setEditingId(null)} disabled={saving}>
                          Cancel
                        </GhostButton>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-heading text-base text-midnight">{coupon.code}</p>
                        <p className="text-xs text-midnight/60">
                          {coupon.type === "percent" ? `${coupon.value}% off` : `৳${(coupon.value / 100).toFixed(2)} off`} —{" "}
                          {SCOPE_LABEL[coupon.scope]}
                        </p>
                        <p className="mt-1 text-xs text-midnight/60">
                          Used {coupon.usesTotal}
                          {coupon.maxUsesTotal !== null ? ` / ${coupon.maxUsesTotal}` : ""} times
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <StatusPill on={coupon.active} onLabel="Active" offLabel="Inactive" />
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <GhostButton type="button" onClick={() => handleToggleActive(coupon)} disabled={saving}>
                          {coupon.active ? "Deactivate" : "Activate"}
                        </GhostButton>
                        <GhostButton
                          type="button"
                          onClick={() => {
                            setEditingId(coupon.id);
                            setEditForm(toFormState(coupon));
                            setSaveError(null);
                          }}
                        >
                          Edit
                        </GhostButton>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {creating ? (
            <Panel>
              <div className="flex flex-col gap-3">
                {renderForm(createForm, setCreateForm, state.categories, state.products)}
                <div className="flex gap-3">
                  <PrimaryButton type="button" pending={saving} onClick={handleCreate}>
                    Create coupon
                  </PrimaryButton>
                  <GhostButton
                    type="button"
                    onClick={() => {
                      setCreating(false);
                      setCreateForm(EMPTY_FORM);
                    }}
                    disabled={saving}
                  >
                    Cancel
                  </GhostButton>
                </div>
              </div>
            </Panel>
          ) : (
            <GhostButton type="button" onClick={() => setCreating(true)}>
              Create a coupon
            </GhostButton>
          )}
        </>
      ) : null}
    </div>
  );
}
