"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/context/session-context";
import { CaptchaField } from "@/components/captcha-field";
import { apiFetch } from "@/lib/api-client";
import { fetchCaptchaChallenge, type CaptchaChallenge } from "@/lib/auth-api";
import { friendlyErrorMessage } from "@/lib/error-messages";
import { phoneSchema, otpCodeSchema, captchaAnswerSchema } from "@/lib/validation/auth";

type Step = "phone" | "code";

const RESEND_COOLDOWN_SECONDS = 30;

export default function CustomerLoginPage() {
  const router = useRouter();
  const { status, signIn } = useSession();

  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [phoneFieldError, setPhoneFieldError] = useState<string | null>(null);
  const [codeFieldError, setCodeFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const codeInputRef = useRef<HTMLInputElement>(null);

  // null = not loaded yet; { enabled: false } hides the field entirely and
  // the request proceeds without captcha fields (auth.login_captcha off).
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaFieldError, setCaptchaFieldError] = useState<string | null>(null);

  const loadCaptcha = useCallback(() => {
    setCaptchaAnswer("");
    setCaptchaFieldError(null);
    void fetchCaptchaChallenge()
      .then(setCaptcha)
      .catch(() => setCaptcha({ enabled: false }));
  }, []);

  useEffect(() => {
    loadCaptcha();
  }, [loadCaptcha]);

  // Already signed in (e.g. silent refresh resolved) — nothing to do here.
  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/account");
    }
  }, [status, router]);

  // Client-side-only cooldown so the resend button can't be spammed. The
  // server's real rate limit (RATE_LIMITED) is the actual guard; this is UX
  // politeness only.
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    if (step === "code") {
      codeInputRef.current?.focus();
    }
  }, [step]);

  const requestOtp = useCallback(
    async (targetPhone: string) => {
      setFormError(null);
      setSubmitting(true);
      try {
        await apiFetch("/auth/customer/otp/request", {
          method: "POST",
          body: {
            phone: targetPhone,
            ...(captcha?.enabled
              ? { captchaChallengeId: captcha.challengeId, captchaAnswer }
              : {}),
          },
        });
        setStep("code");
        setCooldown(RESEND_COOLDOWN_SECONDS);
      } catch (error) {
        setFormError(friendlyErrorMessage(error));
      } finally {
        setSubmitting(false);
        // Single-use: fetch a fresh one for the next attempt (resend, or a
        // retry after a wrong/expired answer).
        if (captcha?.enabled) loadCaptcha();
      }
    },
    [captcha, captchaAnswer, loadCaptcha]
  );

  const handlePhoneSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const result = phoneSchema.safeParse(phone);
      if (!result.success) {
        setPhoneFieldError(result.error.issues[0]?.message ?? "Enter a valid phone number.");
        return;
      }
      setPhoneFieldError(null);

      if (captcha?.enabled) {
        const captchaResult = captchaAnswerSchema.safeParse(captchaAnswer);
        if (!captchaResult.success) {
          setCaptchaFieldError(captchaResult.error.issues[0]?.message ?? "Enter the 4 digits shown above.");
          return;
        }
        setCaptchaFieldError(null);
      }

      setPhone(result.data);
      void requestOtp(result.data);
    },
    [phone, captcha, captchaAnswer, requestOtp]
  );

  const handleCodeSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const result = otpCodeSchema.safeParse(code);
      if (!result.success) {
        setCodeFieldError(result.error.issues[0]?.message ?? "Enter the 6-digit code.");
        return;
      }
      setCodeFieldError(null);
      setFormError(null);
      setSubmitting(true);

      (async () => {
        try {
          const verified = await apiFetch<{ accessToken: string }>("/auth/customer/otp/verify", {
            method: "POST",
            body: { phone, code: result.data },
          });
          signIn(verified.accessToken);
          router.replace("/account");
        } catch (error) {
          setFormError(friendlyErrorMessage(error));
        } finally {
          setSubmitting(false);
        }
      })();
    },
    [phone, code, signIn, router]
  );

  const handleResend = useCallback(() => {
    if (cooldown > 0 || submitting) return;
    if (captcha?.enabled) {
      const captchaResult = captchaAnswerSchema.safeParse(captchaAnswer);
      if (!captchaResult.success) {
        setCaptchaFieldError(captchaResult.error.issues[0]?.message ?? "Enter the 4 digits shown above.");
        return;
      }
      setCaptchaFieldError(null);
    }
    void requestOtp(phone);
  }, [cooldown, submitting, phone, captcha, captchaAnswer, requestOtp]);

  const handleChangeNumber = useCallback(() => {
    setStep("phone");
    setCode("");
    setCodeFieldError(null);
    setFormError(null);
  }, []);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center gap-8 px-4 py-16">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="font-heading text-2xl text-midnight">Sign in</h1>
        <p className="text-sm text-midnight/70">
          {step === "phone"
            ? "Enter your phone number and we'll text you a one-time code."
            : `Enter the 6-digit code we sent to ${phone}.`}
        </p>
      </div>

      {formError ? (
        <p
          role="alert"
          aria-live="assertive"
          className="rounded-md border border-deep-orchid/30 bg-petal px-4 py-3 text-sm text-midnight"
        >
          {formError}
        </p>
      ) : null}

      {captcha?.enabled ? (
        <CaptchaField
          digits={captcha.digits}
          answer={captchaAnswer}
          onAnswerChange={setCaptchaAnswer}
          onRefresh={loadCaptcha}
          disabled={submitting}
          error={captchaFieldError}
        />
      ) : null}

      {step === "phone" ? (
        <form onSubmit={handlePhoneSubmit} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="phone" className="text-sm font-medium text-midnight">
              Phone number
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="01712345678"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              disabled={submitting}
              aria-invalid={phoneFieldError ? true : undefined}
              aria-describedby={phoneFieldError ? "phone-error" : undefined}
              className="min-h-[44px] rounded-md border border-midnight/20 bg-white px-3 text-base text-midnight placeholder:text-midnight/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:opacity-60"
            />
            {phoneFieldError ? (
              <p id="phone-error" className="text-sm text-deep-orchid">
                {phoneFieldError}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] rounded-md bg-deep-orchid px-4 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Sending code…" : "Send code"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleCodeSubmit} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="code" className="text-sm font-medium text-midnight">
              6-digit code
            </label>
            <input
              id="code"
              name="code"
              ref={codeInputRef}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="123456"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, ""))}
              disabled={submitting}
              aria-invalid={codeFieldError ? true : undefined}
              aria-describedby={codeFieldError ? "code-error" : undefined}
              className="min-h-[44px] rounded-md border border-midnight/20 bg-white px-3 text-base tracking-[0.3em] text-midnight placeholder:tracking-normal placeholder:text-midnight/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:opacity-60"
            />
            {codeFieldError ? (
              <p id="code-error" className="text-sm text-deep-orchid">
                {codeFieldError}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] rounded-md bg-deep-orchid px-4 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Verifying…" : "Verify and sign in"}
          </button>

          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={handleChangeNumber}
              disabled={submitting}
              className="min-h-[44px] text-midnight/70 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:opacity-60"
            >
              Change number
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || submitting}
              className="min-h-[44px] text-deep-orchid underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:text-midnight/40 disabled:no-underline"
            >
              {cooldown > 0 ? `Resend code (${cooldown}s)` : "Resend code"}
            </button>
          </div>
        </form>
      )}

      <p className="text-center text-xs text-midnight/50">
        No account yet? Signing in with your phone number creates one automatically.
      </p>
    </main>
  );
}
