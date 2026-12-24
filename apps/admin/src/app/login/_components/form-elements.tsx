// Small shared presentational pieces for the login/enrollment steps, kept
// local to this route — not generic enough (or needed elsewhere) to justify
// a shared UI package yet.
import Image from "next/image";
import type { InputHTMLAttributes } from "react";

export function Field({
  label,
  error,
  ...inputProps
}: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-left">
      <span className="text-sm font-medium text-foreground">{label}</span>
      <input
        {...inputProps}
        aria-invalid={error ? true : undefined}
        className="min-h-[44px] rounded-lg border border-input bg-card px-3.5 py-2.5 text-base shadow-sm text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
      />
      {error ? (
        <span className="text-xs text-destructive" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function PrimaryButton({
  children,
  pending,
  ...rest
}: { children: React.ReactNode; pending?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || pending}
      className="min-h-[44px] w-full rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}

export function GhostButton({
  children,
  ...rest
}: { children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className="min-h-[40px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/**
 * Rendered only when POST /auth/captcha/challenge comes back `enabled: true`
 * (the `auth.login_captcha` flag) — a plain 4-digit code re-typed by the
 * signed-out staff member, not a distorted image captcha (same no-native-
 * image-library reasoning as the API's MediaStorage comment). It's bot
 * friction on top of the existing login rate limits, not a replacement.
 */
export function CaptchaField({
  digits,
  answer,
  onAnswerChange,
  onRefresh,
  disabled,
  error,
}: {
  digits: string;
  answer: string;
  onAnswerChange: (value: string) => void;
  onRefresh: () => void;
  disabled?: boolean;
  error?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-left">
      <span className="text-sm font-medium text-foreground">Enter the 4 digits shown</span>
      <div className="flex items-center gap-3">
        <div
          aria-hidden
          className="select-none rounded-lg border border-border bg-muted px-4 py-2 font-mono text-xl font-bold tracking-[0.4em] text-foreground"
          style={{ backgroundImage: "repeating-linear-gradient(45deg, rgb(var(--foreground) / 0.06) 0 2px, transparent 2px 8px)" }}
        >
          {digits}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={disabled}
          className="min-h-[44px] px-2 text-sm font-medium text-foreground underline underline-offset-2 hover:text-primary disabled:opacity-50"
        >
          New code
        </button>
      </div>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={4}
        autoComplete="off"
        placeholder="0000"
        value={answer}
        onChange={(event) => onAnswerChange(event.target.value.replace(/[^0-9]/g, ""))}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        className="min-h-[44px] rounded-lg border border-input bg-card px-3.5 py-2.5 text-base shadow-sm tracking-[0.3em] text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
      />
      {error ? (
        <span className="text-xs text-destructive" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {message}
    </p>
  );
}

export function InfoBanner({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-border bg-muted px-4 py-3 text-left text-sm text-foreground">
      {message}
    </p>
  );
}

export function LoginShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 sm:px-6">
      <Image src="/brand/logo-header-color.svg" alt="Queen's Export" width={168} height={48} priority className="mb-8 h-auto w-[168px]" />
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">{children}</div>
      <p className="mt-6 text-center text-xs text-muted-foreground">Staff only. Every sign-in is logged.</p>
    </main>
  );
}
