"use client";

import Link from "next/link";
import { useState } from "react";
import { ApiError, createStaffAccount, STAFF_ROLES, type StaffRole } from "@/lib/api-client";
import { copyForErrorCode, GENERIC_ERROR_MESSAGE } from "@/lib/api-errors";
import { useAuth } from "@/lib/auth-context";
import { createStaffAccountSchema } from "@/lib/validation";
import { ErrorBanner, Field, InfoBanner, Panel, PrimaryButton, SelectField } from "../../_components/ui";
import { useOwnerGate } from "../_components/owner-gate";
import { ROLE_LABELS } from "../_components/staff-row";

type FieldErrors = Partial<Record<"email" | "phone" | "role" | "temporaryPassword", string>>;

export default function NewStaffAccountPage() {
  const { accessToken } = useAuth();
  // Re-checks Owner access directly (rather than trusting that the staff
  // list page already checked) so a non-owner who navigates straight to
  // /staff/new doesn't see a form whose submit would just 403.
  const { state } = useOwnerGate();

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<StaffRole>("order_desk");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<{ label: string; password: string } | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = createStaffAccountSchema.safeParse({ email, phone, role, temporaryPassword });
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        email: errors.email?.[0],
        phone: errors.phone?.[0],
        role: errors.role?.[0],
        temporaryPassword: errors.temporaryPassword?.[0],
      });
      return;
    }
    setFieldErrors({});

    if (!accessToken) return;
    setPending(true);
    try {
      const account = await createStaffAccount(accessToken, {
        email: parsed.data.email.trim() || null,
        phone: parsed.data.phone.trim() || null,
        role: parsed.data.role,
        temporaryPassword: parsed.data.temporaryPassword,
      });
      setCreated({
        label: account.email ?? account.phone ?? "the new account",
        password: parsed.data.temporaryPassword,
      });
    } catch (error) {
      setFormError(error instanceof ApiError ? copyForErrorCode(error.code) : GENERIC_ERROR_MESSAGE);
    } finally {
      setPending(false);
    }
  }

  if (state.status === "loading") {
    return <p className="text-sm text-muted-foreground">Checking access…</p>;
  }

  if (state.status === "forbidden") {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm font-semibold text-foreground">Owner access only</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Staff management is limited to Owner-role accounts. Ask an Owner if you need access.
        </p>
      </div>
    );
  }

  if (state.status === "error") {
    return <ErrorBanner message={state.message} />;
  }

  if (created) {
    return (
      <Panel>
        <div className="flex flex-col gap-4">
          <h1 className="font-heading text-xl font-semibold text-foreground">Account created</h1>
          <InfoBanner
            message={`Share this temporary password with ${created.label} directly (there's no automatic delivery) — they should change it on first login from Change password.`}
          />
          <p className="rounded-lg bg-muted px-4 py-3 font-mono text-sm tracking-wide text-foreground">
            {created.password}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/staff"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Back to staff list
            </Link>
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <Panel>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-heading text-xl font-semibold text-foreground">Add a staff account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter at least one of email or phone. The temporary password isn&apos;t emailed or texted — relay it to
            the new hire yourself, and tell them to change it after they sign in.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {formError ? <ErrorBanner message={formError} /> : null}

          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={fieldErrors.email}
            disabled={pending}
          />
          <Field
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="off"
            placeholder="+8801xxxxxxxxx"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            error={fieldErrors.phone}
            disabled={pending}
          />
          <SelectField
            label="Role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as StaffRole)}
            error={fieldErrors.role}
            disabled={pending}
          >
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </SelectField>
          <Field
            label="Temporary password"
            name="temporaryPassword"
            type="text"
            autoComplete="off"
            hint="At least 12 characters. Relay it to the new hire directly."
            value={temporaryPassword}
            onChange={(event) => setTemporaryPassword(event.target.value)}
            error={fieldErrors.temporaryPassword}
            disabled={pending}
          />

          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" pending={pending}>
              Create account
            </PrimaryButton>
            <Link
              href="/staff"
              aria-disabled={pending}
              tabIndex={pending ? -1 : undefined}
              className={`inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                pending ? "pointer-events-none opacity-50" : ""
              }`}
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </Panel>
  );
}
