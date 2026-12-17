"use client";

import { STAFF_ROLES, type StaffAccount, type StaffRole } from "@/lib/api-client";
import { GhostButton, StatusPill } from "../../_components/ui";

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: "Owner",
  manager: "Manager",
  order_desk: "Order desk",
  packer: "Packer",
  support: "Support",
  content_editor: "Content editor",
};

export function accountLabel(account: StaffAccount): string {
  return account.email ?? account.phone ?? "This account";
}

function formatCreatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" });
}

// One instance of this per account — same markup renders as a stacked card
// at 375px and as a grid "table row" at sm+ (see the column header row in
// the parent), purely via Tailwind responsive classes. Avoids mounting two
// parallel copies of the row (and its interactive state) for one account.
export function StaffRow({
  account,
  onRequestRoleChange,
  onRequestDeactivate,
  onRequestReactivate,
  onRequestForceTotpReset,
}: {
  account: StaffAccount;
  onRequestRoleChange: (account: StaffAccount, role: StaffRole) => void;
  onRequestDeactivate: (account: StaffAccount) => void;
  onRequestReactivate: (account: StaffAccount) => void;
  onRequestForceTotpReset: (account: StaffAccount) => void;
}) {
  return (
    <li className="rounded-xl bg-white p-4 shadow-sm sm:grid sm:grid-cols-[1.4fr_1fr_0.8fr_1fr_0.9fr_auto] sm:items-center sm:gap-3 sm:p-4">
      <div className="flex flex-col gap-0.5 border-b border-midnight/10 pb-3 sm:border-0 sm:pb-0">
        <span className="font-heading text-sm text-midnight">{account.email ?? account.phone}</span>
        {account.email && account.phone ? <span className="text-xs text-midnight/60">{account.phone}</span> : null}
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 sm:pt-0">
        <MobileLabel>Role</MobileLabel>
        <label className="sr-only" htmlFor={`role-${account.id}`}>
          Role for {accountLabel(account)}
        </label>
        <select
          id={`role-${account.id}`}
          value={account.role}
          disabled={!account.active}
          onChange={(event) => {
            const role = event.target.value as StaffRole;
            if (role !== account.role) onRequestRoleChange(account, role);
          }}
          className="min-h-[44px] rounded-lg border border-midnight/15 bg-white px-3 py-2 text-sm text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {STAFF_ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 sm:pt-0">
        <MobileLabel>Status</MobileLabel>
        <StatusPill on={account.active} onLabel="Active" offLabel="Inactive" />
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 sm:pt-0">
        <MobileLabel>TOTP</MobileLabel>
        <StatusPill on={account.totpEnabled} onLabel="Enrolled" offLabel="Not enrolled" />
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 sm:pt-0">
        <MobileLabel>Created</MobileLabel>
        <span className="text-sm text-midnight/70">{formatCreatedAt(account.createdAt)}</span>
      </div>

      <div className="flex flex-wrap gap-2 pt-3 sm:justify-end sm:pt-0">
        {account.active ? (
          <>
            <GhostButton type="button" onClick={() => onRequestForceTotpReset(account)}>
              Force TOTP reset
            </GhostButton>
            <GhostButton type="button" onClick={() => onRequestDeactivate(account)}>
              Deactivate
            </GhostButton>
          </>
        ) : (
          <GhostButton type="button" onClick={() => onRequestReactivate(account)}>
            Reactivate
          </GhostButton>
        )}
      </div>
    </li>
  );
}

function MobileLabel({ children }: { children: React.ReactNode }) {
  return <span className="font-heading text-xs uppercase tracking-wide text-midnight/50 sm:hidden">{children}</span>;
}
