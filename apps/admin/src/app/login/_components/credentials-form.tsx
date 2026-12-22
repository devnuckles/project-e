"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  ApiError,
  fetchCaptchaChallenge,
  staffLogin,
  type CaptchaChallenge,
  type StaffLoginResult,
} from "@/lib/api-client";
import { copyForErrorCode } from "@/lib/api-errors";
import { captchaAnswerSchema, credentialsSchema } from "@/lib/validation";
import { CaptchaField, ErrorBanner, Field, InfoBanner, LoginShell, PrimaryButton } from "./form-elements";

export function CredentialsForm({
  onSuccess,
  noticeMessage,
}: {
  onSuccess: (result: StaffLoginResult) => void;
  noticeMessage?: string;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string; captcha?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // null = not loaded yet; { enabled: false } hides the field entirely and
  // the request proceeds without captcha fields (auth.login_captcha off).
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");

  const loadCaptcha = useCallback(() => {
    setCaptchaAnswer("");
    void fetchCaptchaChallenge()
      .then(setCaptcha)
      .catch(() => setCaptcha({ enabled: false }));
  }, []);

  useEffect(() => {
    loadCaptcha();
  }, [loadCaptcha]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = credentialsSchema.safeParse({ identifier, password });
    const captchaParsed = captcha?.enabled ? captchaAnswerSchema.safeParse(captchaAnswer) : null;
    if (!parsed.success || (captchaParsed && !captchaParsed.success)) {
      const errors = parsed.success ? {} : parsed.error.flatten().fieldErrors;
      setFieldErrors({
        identifier: errors.identifier?.[0],
        password: errors.password?.[0],
        captcha: captchaParsed && !captchaParsed.success ? captchaParsed.error.issues[0]?.message : undefined,
      });
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const result = await staffLogin(
        parsed.data.identifier,
        parsed.data.password,
        captcha?.enabled ? { challengeId: captcha.challengeId, answer: captchaAnswer } : undefined
      );
      onSuccess(result);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined;
      setFormError(copyForErrorCode(code));
    } finally {
      setPending(false);
      // Single-use: fetch a fresh one for the next attempt.
      if (captcha?.enabled) loadCaptcha();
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
        {captcha?.enabled ? (
          <CaptchaField
            digits={captcha.digits}
            answer={captchaAnswer}
            onAnswerChange={setCaptchaAnswer}
            onRefresh={loadCaptcha}
            disabled={pending}
            error={fieldErrors.captcha}
          />
        ) : null}
        <PrimaryButton type="submit" pending={pending}>
          Sign in
        </PrimaryButton>
      </form>
    </LoginShell>
  );
}
