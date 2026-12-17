// Small shared presentational pieces for the login/enrollment steps, kept
// local to this route — not generic enough (or needed elsewhere) to justify
// a shared UI package yet.
import type { InputHTMLAttributes } from "react";

export function Field({
  label,
  error,
  ...inputProps
}: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-left">
      <span className="font-heading text-xs uppercase tracking-wide text-midnight/70">{label}</span>
      <input
        {...inputProps}
        aria-invalid={error ? true : undefined}
        className="min-h-[44px] rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40 disabled:cursor-not-allowed disabled:opacity-50"
      />
      {error ? (
        <span className="text-xs text-deep-orchid" role="alert">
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
      className="min-h-[44px] rounded-lg bg-deep-orchid px-6 py-3 font-heading text-sm tracking-wide text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-50"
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
      className="min-h-[36px] rounded-md border border-midnight/20 px-3 py-1.5 text-xs font-heading tracking-wide text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-deep-orchid/30 bg-deep-orchid/10 px-4 py-3 text-sm text-deep-orchid"
    >
      {message}
    </p>
  );
}

export function InfoBanner({ message }: { message: string }) {
  return (
    <p className="rounded-lg border-l-4 border-violet bg-petal px-4 py-3 text-left text-sm text-midnight">
      {message}
    </p>
  );
}

export function LoginShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-midnight px-4 py-10 sm:px-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm sm:p-8">{children}</div>
    </main>
  );
}
