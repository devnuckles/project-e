"use client";

import { useState } from "react";
import Image from "next/image";
import { ApiError, staffLogin, type StaffLoginResult } from "@/lib/api-client";
import { copyForErrorCode } from "@/lib/api-errors";
import { credentialsSchema } from "@/lib/validation";
import { ErrorBanner, Field, InfoBanner, LoginShell, PrimaryButton } from "./form-elements";

export function CredentialsForm({
  onSuccess,
  noticeMessage,
}: {
  onSuccess: (result: StaffLoginResult) => void;
  noticeMessage?: string;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = credentialsSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors({ identifier: errors.identifier?.[0], password: errors.password?.[0] });
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const result = await staffLogin(parsed.data.identifier, parsed.data.password);
      onSuccess(result);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined;
      setFormError(copyForErrorCode(code));
    } finally {
      setPending(false);
    }
  }

  return (
    <LoginShell>
      <div className="mb-6 flex flex-col items-center gap-4 text-center">
        <Image src="/brand/logo-header-color.svg" alt="Queen's Export" width={180} height={52} priority />
        <h1 className="font-heading text-xl text-midnight">Staff sign in</h1>
      </div>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {noticeMessage ? <InfoBanner message={noticeMessage} /> : null}
        {formError ? <ErrorBanner message={formError} /> : null}
        <Field
          label="Email or phone"
          name="identifier"
          type="text"
          autoComplete="username"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          error={fieldErrors.identifier}
          disabled={pending}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
          disabled={pending}
        />
        <PrimaryButton type="submit" pending={pending}>
          Sign in
        </PrimaryButton>
      </form>
    </LoginShell>
  );
}
