"use client";

import { useState } from "react";
import { ApiError, staffLoginTotp, type TotpLoginResult } from "@/lib/api-client";
import { copyForErrorCode } from "@/lib/api-errors";
import { totpLoginCodeSchema } from "@/lib/validation";
import { ErrorBanner, Field, LoginShell, PrimaryButton } from "./form-elements";

// Step 2 of login: TOTP already enrolled, needs a 6-digit code (or a
// 10-character backup code — same field, see specs/auth.md).
export function TotpCodeForm({
  pendingLoginToken,
  onSuccess,
  onExpired,
}: {
  pendingLoginToken: string;
  onSuccess: (result: TotpLoginResult) => void;
  onExpired: () => void;
}) {
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = totpLoginCodeSchema.safeParse({ code });
    if (!parsed.success) {
      setFieldError(parsed.error.flatten().fieldErrors.code?.[0]);
      return;
    }
    setFieldError(undefined);
    setPending(true);
    try {
      const result = await staffLoginTotp(pendingLoginToken, parsed.data.code);
      onSuccess(result);
    } catch (error) {
      if (error instanceof ApiError && error.code === "INVALID_PENDING_LOGIN") {
        onExpired();
        return;
      }
      const code2 = error instanceof ApiError ? error.code : undefined;
      setFormError(copyForErrorCode(code2));
    } finally {
      setPending(false);
    }
  }

  return (
    <LoginShell>
      <div className="mb-6">
        <h1 className="font-heading text-xl font-semibold text-foreground">Enter your code</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Open your authenticator app and enter the current 6-digit code, or use a backup code.
        </p>
      </div>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {formError ? <ErrorBanner message={formError} /> : null}
        <Field
          label="Authentication code"
          name="code"
          type="text"
          inputMode="text"
          autoComplete="one-time-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          error={fieldError}
          disabled={pending}
        />
        <PrimaryButton type="submit" pending={pending}>
          Verify
        </PrimaryButton>
      </form>
    </LoginShell>
  );
}
