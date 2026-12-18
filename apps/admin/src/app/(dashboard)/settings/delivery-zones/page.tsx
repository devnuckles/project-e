"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  DELIVERY_ZONE_CHARGE_TYPES,
  createDeliveryZone,
  listDeliveryZones,
  updateDeliveryZone,
  type DeliveryZone,
  type DeliveryZoneChargeType,
  type DeliveryZoneInput,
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

const CHARGE_TYPE_LABEL: Record<DeliveryZoneChargeType, string> = {
  fixed: "Fixed charge",
  free: "Free shipping",
  per_kg: "Per-kg charge",
};

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; zones: DeliveryZone[] };

type FormState = {
  district: string;
  thana: string;
  zoneName: string;
  chargeType: DeliveryZoneChargeType;
  deliveryChargeTaka: string;
  perKgBaseTaka: string;
  perKgRateTaka: string;
  codEnabled: boolean;
  advanceRequired: boolean;
};

const EMPTY_FORM: FormState = {
  district: "",
  thana: "",
  zoneName: "",
  chargeType: "fixed",
  deliveryChargeTaka: "",
  perKgBaseTaka: "",
  perKgRateTaka: "",
  codEnabled: true,
  advanceRequired: false,
};

function toFormState(zone: DeliveryZone): FormState {
  return {
    district: zone.district,
    thana: zone.thana,
    zoneName: zone.zoneName,
    chargeType: zone.chargeType,
    deliveryChargeTaka: String(zone.deliveryChargePoisha / 100),
    perKgBaseTaka: zone.perKgBasePoisha !== null ? String(zone.perKgBasePoisha / 100) : "",
    perKgRateTaka: zone.perKgRatePoisha !== null ? String(zone.perKgRatePoisha / 100) : "",
    codEnabled: zone.codEnabled,
    advanceRequired: zone.advanceRequired,
  };
}

/** Whole or up-to-2-decimal Taka, same pattern as the product variant price field. */
function takaToPoisha(taka: string): number {
  return Math.round(Number(taka) * 100);
}

function validate(form: FormState): string | null {
  if (!form.district.trim()) return "Enter a district.";
  if (!form.thana.trim()) return "Enter a thana.";
  if (!form.zoneName.trim()) return "Enter a zone name.";
  if (form.chargeType === "per_kg") {
    if (form.perKgBaseTaka.trim() === "" || Number.isNaN(Number(form.perKgBaseTaka)) || Number(form.perKgBaseTaka) < 0) {
      return "Enter a valid per-kg base charge.";
    }
    if (form.perKgRateTaka.trim() === "" || Number.isNaN(Number(form.perKgRateTaka)) || Number(form.perKgRateTaka) < 0) {
      return "Enter a valid per-kg rate.";
    }
  } else if (form.chargeType === "fixed") {
    if (form.deliveryChargeTaka.trim() === "" || Number.isNaN(Number(form.deliveryChargeTaka)) || Number(form.deliveryChargeTaka) < 0) {
      return "Enter a valid delivery charge.";
    }
  }
  return null;
}

function toInput(form: FormState): DeliveryZoneInput {
  return {
    district: form.district.trim(),
    thana: form.thana.trim(),
    zoneName: form.zoneName.trim(),
    chargeType: form.chargeType,
    deliveryChargePoisha: form.deliveryChargeTaka.trim() === "" ? 0 : takaToPoisha(form.deliveryChargeTaka),
    perKgBasePoisha: form.perKgBaseTaka.trim() === "" ? undefined : takaToPoisha(form.perKgBaseTaka),
    perKgRatePoisha: form.perKgRateTaka.trim() === "" ? undefined : takaToPoisha(form.perKgRateTaka),
    codEnabled: form.codEnabled,
    advanceRequired: form.advanceRequired,
  };
}

/**
 * specs/checkout.md #5a's new admin CRUD — mirrors settings/couriers/page.tsx's
 * gate states (loading/forbidden/error/ready) and Owner/Manager access model
 * (a 403 on the GET is the access gate).
 */
export default function DeliveryZonesPage() {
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

    listDeliveryZones(accessToken)
      .then((zones) => {
        if (!cancelled) setState({ status: "ready", zones });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForApiError(error, "deliveryZones") : "Something went wrong, try again.",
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
      const zone = await createDeliveryZone(accessToken, toInput(createForm));
      setState((prev) => (prev.status === "ready" ? { status: "ready", zones: [...prev.zones, zone] } : prev));
      setCreateForm(EMPTY_FORM);
      setCreating(false);
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error, "deliveryZones") : "Something went wrong, try again.");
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
      const updated = await updateDeliveryZone(accessToken, id, toInput(editForm));
      setState((prev) =>
        prev.status === "ready"
          ? { status: "ready", zones: prev.zones.map((z) => (z.id === id ? updated : z)) }
          : prev
      );
      setEditingId(null);
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error, "deliveryZones") : "Something went wrong, try again.");
    } finally {
      setSaving(false);
    }
  }

  function renderChargeFields(form: FormState, setForm: (updater: (prev: FormState) => FormState) => void) {
    return (
      <>
        <SelectField
          label="Charge type"
          value={form.chargeType}
          onChange={(e) => setForm((prev) => ({ ...prev, chargeType: e.target.value as DeliveryZoneChargeType }))}
        >
          {DELIVERY_ZONE_CHARGE_TYPES.map((type) => (
            <option key={type} value={type}>
              {CHARGE_TYPE_LABEL[type]}
            </option>
          ))}
        </SelectField>
        {form.chargeType === "fixed" ? (
          <Field
            label="Delivery charge (Taka)"
            value={form.deliveryChargeTaka}
            onChange={(e) => setForm((prev) => ({ ...prev, deliveryChargeTaka: e.target.value }))}
            inputMode="decimal"
          />
        ) : null}
        {form.chargeType === "per_kg" ? (
          <>
            <Field
              label="Per-kg base charge (Taka, first kg)"
              value={form.perKgBaseTaka}
              onChange={(e) => setForm((prev) => ({ ...prev, perKgBaseTaka: e.target.value }))}
              inputMode="decimal"
            />
            <Field
              label="Per-kg rate (Taka, each extra kg)"
              value={form.perKgRateTaka}
              onChange={(e) => setForm((prev) => ({ ...prev, perKgRateTaka: e.target.value }))}
              inputMode="decimal"
            />
          </>
        ) : null}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Delivery zones"
        subtitle="Districts/thanas and how each one's delivery charge is calculated (fixed, free, or per-kg)."
      />

      {state.status === "loading" ? <LoadingState label="Loading delivery zones…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-2xl border-l-4 border-violet bg-white p-6 shadow-sm">
          <p className="font-heading text-sm text-midnight">Owner or Manager access only</p>
          <p className="mt-1 text-sm text-midnight/70">
            Delivery zone settings are limited to Owner and Manager accounts. Ask one of them if you need access.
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

          {state.zones.length === 0 ? (
            <EmptyState title="No delivery zones yet" message="Add one below to start quoting delivery charges." />
          ) : (
            <ul className="flex flex-col gap-3">
              {state.zones.map((zone) => (
                <li key={zone.id} className="rounded-2xl bg-white p-4 shadow-sm">
                  {editingId === zone.id ? (
                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Field
                          label="District"
                          value={editForm.district}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, district: e.target.value }))}
                        />
                        <Field
                          label="Thana"
                          value={editForm.thana}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, thana: e.target.value }))}
                        />
                        <Field
                          label="Zone name"
                          value={editForm.zoneName}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, zoneName: e.target.value }))}
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{renderChargeFields(editForm, setEditForm)}</div>
                      <div className="flex flex-wrap gap-4">
                        <label className="flex items-center gap-2 text-sm text-midnight">
                          <input
                            type="checkbox"
                            className="h-5 w-5 shrink-0 accent-deep-orchid"
                            checked={editForm.codEnabled}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, codEnabled: e.target.checked }))}
                          />
                          Cash on delivery allowed
                        </label>
                        <label className="flex items-center gap-2 text-sm text-midnight">
                          <input
                            type="checkbox"
                            className="h-5 w-5 shrink-0 accent-deep-orchid"
                            checked={editForm.advanceRequired}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, advanceRequired: e.target.checked }))}
                          />
                          Advance payment required
                        </label>
                      </div>
                      <div className="flex gap-3">
                        <PrimaryButton type="button" pending={saving} onClick={() => handleUpdate(zone.id)}>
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
                        <p className="font-heading text-base text-midnight">
                          {zone.district} — {zone.thana}
                        </p>
                        <p className="text-xs text-midnight/60">{zone.zoneName}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <StatusPill on={zone.chargeType !== "free"} onLabel={CHARGE_TYPE_LABEL[zone.chargeType]} offLabel={CHARGE_TYPE_LABEL[zone.chargeType]} />
                          {zone.chargeType === "fixed" ? (
                            <span className="text-xs text-midnight/60">৳{(zone.deliveryChargePoisha / 100).toFixed(2)}</span>
                          ) : null}
                          {zone.chargeType === "per_kg" ? (
                            <span className="text-xs text-midnight/60">
                              ৳{((zone.perKgBasePoisha ?? 0) / 100).toFixed(2)} base + ৳{((zone.perKgRatePoisha ?? 0) / 100).toFixed(2)}/extra kg
                            </span>
                          ) : null}
                          <StatusPill on={zone.codEnabled} onLabel="COD allowed" offLabel="COD disabled" />
                          <StatusPill on={zone.advanceRequired} onLabel="Advance required" offLabel="No advance required" />
                        </div>
                      </div>
                      <GhostButton
                        type="button"
                        onClick={() => {
                          setEditingId(zone.id);
                          setEditForm(toFormState(zone));
                          setSaveError(null);
                        }}
                      >
                        Edit
                      </GhostButton>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {creating ? (
            <Panel>
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field
                    label="District"
                    value={createForm.district}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, district: e.target.value }))}
                  />
                  <Field
                    label="Thana"
                    value={createForm.thana}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, thana: e.target.value }))}
                  />
                  <Field
                    label="Zone name"
                    value={createForm.zoneName}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, zoneName: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{renderChargeFields(createForm, setCreateForm)}</div>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-sm text-midnight">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-deep-orchid"
                      checked={createForm.codEnabled}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, codEnabled: e.target.checked }))}
                    />
                    Cash on delivery allowed
                  </label>
                  <label className="flex items-center gap-2 text-sm text-midnight">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-deep-orchid"
                      checked={createForm.advanceRequired}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, advanceRequired: e.target.checked }))}
                    />
                    Advance payment required
                  </label>
                </div>
                <div className="flex gap-3">
                  <PrimaryButton type="button" pending={saving} onClick={handleCreate}>
                    Add zone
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
              Add a delivery zone
            </GhostButton>
          )}
        </>
      ) : null}
    </div>
  );
}
