"use client";

import { useState } from "react";
import { ApiError, changeOwnPassword } from "@/lib/api-client";
import { copyForErrorCode, GENERIC_ERROR_MESSAGE } from "@/lib/api-errors";
import { useAuth } from "@/lib/auth-context";
import { changePasswordSchema } from "@/lib/validation";
import { ErrorBanner, Field, InfoBanner, Panel, PrimaryButton } from "../../_components/ui";

type FieldErrors = Partial<Record<"currentPassword" | "newPassword", string>>;

// Any authenticated staff member can reach this screen (unlike /staff) —
// per the brief, it's the one exception to the Owner-only gate.
export default function ChangePasswordPage() {
  const { accessToken } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors({ currentPassword: errors.currentPassword?.[0], newPassword: errors.newPassword?.[0] });
      return;
    }
    setFieldErrors({});

    if (!accessToken) return;
    setPending(true);
    try {
      await changeOwnPassword(accessToken, parsed.data);
      setCurrentPassword("");
      setNewPassword("");
      setDone(true);
    } catch (error) {
      setFormError(
        error instanceof ApiError ? copyForErrorCode(error.code, "changePassword") : GENERIC_ERROR_MESSAGE
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Panel>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-heading text-xl font-semibold text-foreground">Change your password</h1>
        </div>

        <InfoBanner message="Changing your password immediately signs out every other device you're logged in on. This device stays signed in." />

        {done ? (
          <p role="status" className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
            Your password was changed. Any other active sessions have been signed out.
          </p>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {formError ? <ErrorBanner message={formError} /> : null}

          <Field
            label="Current password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            error={fieldErrors.currentPassword}
            disabled={pending}
          />
          <Field
            label="New password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            hint="At least 12 characters."
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            error={fieldErrors.newPassword}
            disabled={pending}
          />

          <PrimaryButton type="submit" pending={pending}>
            Change password
          </PrimaryButton>
        </form>
      </div>
    </Panel>
  );
}
