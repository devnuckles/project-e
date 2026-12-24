"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  addBlocklistedPhone,
  listBlocklistedPhones,
  removeBlocklistedPhone,
  type BlocklistedPhone,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { useAuth } from "@/lib/auth-context";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import {
  DangerButton,
  EmptyState,
  ErrorBanner,
  Field,
  GhostButton,
  LoadingState,
  PageHeading,
  Panel,
  PrimaryButton,
} from "../../_components/ui";

type GateState =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; entries: BlocklistedPhone[] };

export default function BlocklistPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<GateState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const [pendingRemoval, setPendingRemoval] = useState<BlocklistedPhone | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setState({ status: "loading" });

    // GET is open to Support (view-only) too, so a 403 here means a role
    // with no access at all (Packer/Content editor) — same pattern as
    // feature-flags/page.tsx's Owner-only gate, just a wider allowlist.
    listBlocklistedPhones(accessToken)
      .then((entries) => {
        if (!cancelled) setState({ status: "ready", entries });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? copyForApiError(error, "blocklist") : "Something went wrong, try again.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!accessToken || state.status !== "ready") return;
    setAdding(true);
    setAddError(null);
    try {
      const entry = await addBlocklistedPhone(accessToken, phone.trim(), reason.trim());
      setState({ status: "ready", entries: [entry, ...state.entries] });
      setPhone("");
      setReason("");
    } catch (error) {
      setAddError(error instanceof ApiError ? copyForApiError(error, "blocklist") : "Something went wrong, try again.");
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove() {
    if (!accessToken || state.status !== "ready" || !pendingRemoval) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await removeBlocklistedPhone(accessToken, pendingRemoval.phone);
      setState({ status: "ready", entries: state.entries.filter((e) => e.id !== pendingRemoval.id) });
      setPendingRemoval(null);
    } catch (error) {
      setRemoveError(error instanceof ApiError ? copyForApiError(error, "blocklist") : "Something went wrong, try again.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Phone blocklist"
        subtitle="Orders from these numbers are flagged before confirmation."
      />

      {state.status === "loading" ? <LoadingState label="Loading blocklist…" /> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm font-semibold text-foreground">No access</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The blocklist is limited to Owner, Manager, Order desk and Support accounts. Ask an owner or manager if you
            need access.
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
          <Panel>
            <form onSubmit={handleAdd} className="flex flex-col gap-4">
              <h2 className="font-heading text-base font-semibold text-foreground">Blocklist a phone number</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Phone number"
                  placeholder="01812345678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
                <Field
                  label="Reason"
                  placeholder="Refused 3 COD parcels in a row"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                />
              </div>
              {addError ? <ErrorBanner message={addError} /> : null}
              <div>
                <PrimaryButton type="submit" pending={adding}>
                  Add to blocklist
                </PrimaryButton>
              </div>
            </form>
          </Panel>

          {state.entries.length === 0 ? (
            <EmptyState title="Blocklist is empty" message="No phone numbers have been blocklisted yet." />
          ) : (
            <ul className="flex flex-col gap-3">
              {state.entries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-heading text-base font-semibold text-foreground">{entry.phone}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{entry.reason}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Blocklisted {new Date(entry.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <DangerButton type="button" onClick={() => setPendingRemoval(entry)}>
                    Remove
                  </DangerButton>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      <ConfirmDialog
        open={pendingRemoval !== null}
        title="Remove from blocklist?"
        description={
          pendingRemoval ? (
            <>
              Orders from <strong>{pendingRemoval.phone}</strong> will no longer be flagged as blocklisted.
            </>
          ) : (
            ""
          )
        }
        confirmLabel="Remove"
        pending={removing}
        error={removeError}
        onConfirm={handleRemove}
        onClose={() => {
          setPendingRemoval(null);
          setRemoveError(null);
        }}
      />
    </div>
  );
}
