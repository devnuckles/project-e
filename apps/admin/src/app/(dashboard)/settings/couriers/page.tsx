"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  COURIERS,
  listCourierDistrictDefaults,
  setCourierDistrictDefault,
  type Courier,
  type CourierDistrictDefault,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { EmptyState, ErrorBanner, Field, GhostButton, LoadingState, PageHeading, SelectField } from "../../_components/ui";

const COURIER_LABEL: Record<Courier, string> = {
  pathao: "Pathao",
  steadfast: "Steadfast",
};

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; defaults: CourierDistrictDefault[] };

/**
 * specs/courier-booking.md #2's settings surface — Owner/Manager-gated the
 * same way feature-flags/page.tsx gates Owner-only (a 403 on the GET call
 * is the access gate), except here either role passes server-side, so a
 * 403 here specifically means neither Owner nor Manager.
 */
export default function CourierDistrictDefaultsPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  const [newDistrict, setNewDistrict] = useState("");
  const [newCourier, setNewCourier] = useState<Courier>("pathao");
  const [savingDistrict, setSavingDistrict] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    listCourierDistrictDefaults(accessToken)
      .then((defaults) => {
        if (!cancelled) setState({ status: "ready", defaults });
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

  async function handleSetDefault(district: string, courier: Courier) {
    if (!accessToken) return;
    setSavingDistrict(district);
    setSaveError(null);
    try {
      const updated = await setCourierDistrictDefault(accessToken, district, courier);
      setState((prev) =>
        prev.status === "ready"
          ? {
              status: "ready",
              defaults: prev.defaults.some((d) => d.district === district)
                ? prev.defaults.map((d) => (d.district === district ? updated : d))
                : [...prev.defaults, updated].sort((a, b) => a.district.localeCompare(b.district)),
            }
          : prev
      );
    } catch (error) {
      setSaveError(error instanceof ApiError ? copyForApiError(error) : "Something went wrong, try again.");
    } finally {
      setSavingDistrict(null);
    }
  }

  async function handleAddDistrict() {
    const district = newDistrict.trim();
    if (!district) {
      setSaveError("Enter a district name.");
      return;
    }
    await handleSetDefault(district, newCourier);
    setNewDistrict("");
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Courier district defaults"
        subtitle="The courier used for each district unless staff override it on a specific order."
      />

      {state.status === "loading" ? <LoadingState label="Loading courier settings…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm font-semibold text-foreground">Owner or Manager access only</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Courier settings are limited to Owner and Manager accounts. Ask one of them if you need access.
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

          {state.defaults.length === 0 ? (
            <EmptyState title="No districts configured yet" message="Add one below to set its default courier." />
          ) : (
            <ul className="flex flex-col gap-3">
              {state.defaults.map((entry) => (
                <li
                  key={entry.district}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-heading text-base font-semibold text-foreground">{entry.district}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Last changed {new Date(entry.updatedAt).toLocaleString()}</p>
                  </div>
                  <div className="max-w-[200px]">
                    <SelectField
                      label="Default courier"
                      value={entry.courier}
                      disabled={savingDistrict === entry.district}
                      onChange={(event) => handleSetDefault(entry.district, event.target.value as Courier)}
                    >
                      {COURIERS.map((courier) => (
                        <option key={courier} value={courier}>
                          {COURIER_LABEL[courier]}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-end sm:gap-4">
            <div className="flex-1">
              <Field
                label="Add a district"
                value={newDistrict}
                onChange={(event) => setNewDistrict(event.target.value)}
                placeholder="e.g. Khulna"
                disabled={savingDistrict !== null}
              />
            </div>
            <div className="w-full sm:w-[200px]">
              <SelectField
                label="Default courier"
                value={newCourier}
                disabled={savingDistrict !== null}
                onChange={(event) => setNewCourier(event.target.value as Courier)}
              >
                {COURIERS.map((courier) => (
                  <option key={courier} value={courier}>
                    {COURIER_LABEL[courier]}
                  </option>
                ))}
              </SelectField>
            </div>
            <GhostButton type="button" onClick={handleAddDistrict} disabled={savingDistrict !== null}>
              Add
            </GhostButton>
          </div>
        </>
      ) : null}
    </div>
  );
}
