"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ApiError,
  changeStaffRole,
  deactivateStaffAccount,
  forceTotpReset,
  reactivateStaffAccount,
  type StaffAccount,
  type StaffRole,
} from "@/lib/api-client";
import { copyForErrorCode, GENERIC_ERROR_MESSAGE } from "@/lib/api-errors";
import { useAuth } from "@/lib/auth-context";
import { ConfirmDialog } from "../_components/confirm-dialog";
import { ErrorBanner, GhostButton } from "../_components/ui";
import { useOwnerGate } from "./_components/owner-gate";
import { accountLabel, ROLE_LABELS, StaffRow } from "./_components/staff-row";

type PendingAction =
  | { kind: "role"; account: StaffAccount; role: StaffRole }
  | { kind: "deactivate"; account: StaffAccount }
  | { kind: "reactivate"; account: StaffAccount }
  | { kind: "force-totp-reset"; account: StaffAccount };

function describe(pending: PendingAction): { title: string; description: string; confirmLabel: string } {
  const label = accountLabel(pending.account);
  switch (pending.kind) {
    case "role":
      return {
        title: `Change role to ${ROLE_LABELS[pending.role]}?`,
        description: `${label} will be signed out of every device immediately and will need to log in again under the new role.`,
        confirmLabel: "Change role",
      };
    case "deactivate":
      return {
        title: "Deactivate this account?",
        description: `${label} will be signed out of every device immediately and won't be able to sign in until reactivated.`,
        confirmLabel: "Deactivate",
      };
    case "reactivate":
      return {
        title: "Reactivate this account?",
        description: `${label} will be able to sign in again. They'll need to log in fresh — no previous session is restored.`,
        confirmLabel: "Reactivate",
      };
    case "force-totp-reset":
      return {
        title: "Reset authenticator enrollment?",
        description: `${label} will be signed out of every device immediately and will have to set up a new authenticator the next time they log in — identical to a brand-new account.`,
        confirmLabel: "Reset authenticator",
      };
  }
}

export default function StaffListPage() {
  const { accessToken } = useAuth();
  const { state, reload, updateAccount } = useOwnerGate();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function closeDialog() {
    if (submitting) return;
    setPending(null);
    setDialogError(null);
  }

  async function handleConfirm() {
    if (!pending || !accessToken) return;
    setSubmitting(true);
    setDialogError(null);
    try {
      let updated: StaffAccount;
      if (pending.kind === "role") {
        updated = await changeStaffRole(accessToken, pending.account.id, pending.role);
      } else if (pending.kind === "deactivate") {
        updated = await deactivateStaffAccount(accessToken, pending.account.id);
      } else if (pending.kind === "reactivate") {
        updated = await reactivateStaffAccount(accessToken, pending.account.id);
      } else {
        updated = await forceTotpReset(accessToken, pending.account.id);
      }
      updateAccount(updated);
      setPending(null);
      setDialogError(null);
    } catch (error) {
      if (error instanceof ApiError && error.code === "VALIDATION") {
        // Domain-crafted message (e.g. "You cannot deactivate your own
        // account.") — written by our own backend specifically to be shown
        // verbatim, unlike a raw stack/infra error.
        setDialogError(error.message);
      } else if (error instanceof ApiError) {
        setDialogError(copyForErrorCode(error.code));
      } else {
        setDialogError(GENERIC_ERROR_MESSAGE);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Staff accounts</h1>
        {state.status === "ready" ? (
          <Link
            href="/staff/new"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Add staff account
          </Link>
        ) : null}
      </div>

      {state.status === "loading" ? <p className="text-sm text-muted-foreground">Loading staff accounts…</p> : null}

      {state.status === "forbidden" ? (
        <div className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm font-semibold text-foreground">Owner access only</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Staff management is limited to Owner-role accounts. Ask an Owner if you need access.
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
        state.accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No staff accounts yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="hidden text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid sm:grid-cols-[1.4fr_1fr_0.8fr_1fr_0.9fr_auto] sm:gap-3 sm:px-4">
              <span>Account</span>
              <span>Role</span>
              <span>Status</span>
              <span>TOTP</span>
              <span>Created</span>
              <span className="text-right">Actions</span>
            </div>
            <ul className="flex flex-col gap-3">
              {state.accounts.map((account) => (
                <StaffRow
                  key={account.id}
                  account={account}
                  onRequestRoleChange={(acc, role) => {
                    setDialogError(null);
                    setPending({ kind: "role", account: acc, role });
                  }}
                  onRequestDeactivate={(acc) => {
                    setDialogError(null);
                    setPending({ kind: "deactivate", account: acc });
                  }}
                  onRequestReactivate={(acc) => {
                    setDialogError(null);
                    setPending({ kind: "reactivate", account: acc });
                  }}
                  onRequestForceTotpReset={(acc) => {
                    setDialogError(null);
                    setPending({ kind: "force-totp-reset", account: acc });
                  }}
                />
              ))}
            </ul>
          </div>
        )
      ) : null}

      <ConfirmDialog
        open={pending !== null}
        title={pending ? describe(pending).title : ""}
        description={pending ? describe(pending).description : ""}
        confirmLabel={pending ? describe(pending).confirmLabel : "Confirm"}
        pending={submitting}
        error={dialogError}
        onConfirm={handleConfirm}
        onClose={closeDialog}
        destructive
      />
    </div>
  );
}
