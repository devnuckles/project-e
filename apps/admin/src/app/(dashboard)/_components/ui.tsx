// Small shared presentational pieces for every screen under the (dashboard)
// group — mirrors app/login/_components/form-elements.tsx's conventions
// (same tokens, same tap-target/focus rules) but kept local to this group
// since the login route's version is explicitly route-local.
import { forwardRef } from "react";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export function Field({
  label,
  error,
  hint,
  ...inputProps
}: { label: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-left">
      <span className="font-heading text-xs uppercase tracking-wide text-midnight/70">{label}</span>
      <input
        {...inputProps}
        aria-invalid={error ? true : undefined}
        className="min-h-[44px] rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40 disabled:cursor-not-allowed disabled:opacity-50"
      />
      {hint && !error ? <span className="text-xs text-midnight/60">{hint}</span> : null}
      {error ? (
        <span className="text-xs text-danger" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function CheckboxField({
  label,
  hint,
  ...inputProps
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-left">
      <input
        type="checkbox"
        {...inputProps}
        className="mt-1 h-5 w-5 shrink-0 rounded border-midnight/30 text-deep-orchid outline-none focus-visible:ring-2 focus-visible:ring-deep-orchid/40 disabled:cursor-not-allowed disabled:opacity-50"
      />
      <span className="flex flex-col">
        <span className="font-heading text-xs uppercase tracking-wide text-midnight/70">{label}</span>
        {hint ? <span className="text-xs text-midnight/60">{hint}</span> : null}
      </span>
    </label>
  );
}

export function SelectField({
  label,
  error,
  children,
  ...selectProps
}: { label: string; error?: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-left">
      <span className="font-heading text-xs uppercase tracking-wide text-midnight/70">{label}</span>
      <select
        {...selectProps}
        aria-invalid={error ? true : undefined}
        className="min-h-[44px] rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {children}
      </select>
      {error ? (
        <span className="text-xs text-danger" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function TextArea({
  label,
  error,
  hint,
  ...textareaProps
}: { label: string; error?: string; hint?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-left">
      <span className="font-heading text-xs uppercase tracking-wide text-midnight/70">{label}</span>
      <textarea
        {...textareaProps}
        aria-invalid={error ? true : undefined}
        rows={textareaProps.rows ?? 3}
        className="min-h-[88px] rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40 disabled:cursor-not-allowed disabled:opacity-50"
      />
      {hint && !error ? <span className="text-xs text-midnight/60">{hint}</span> : null}
      {error ? (
        <span className="text-xs text-danger" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export const PrimaryButton = forwardRef<
  HTMLButtonElement,
  { children: ReactNode; pending?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>
>(function PrimaryButton({ children, pending, ...rest }, ref) {
  return (
    <button
      {...rest}
      ref={ref}
      disabled={rest.disabled || pending}
      className="min-h-[44px] rounded-lg bg-deep-orchid px-6 py-3 font-heading text-sm tracking-wide text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
});

export const GhostButton = forwardRef<
  HTMLButtonElement,
  { children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>
>(function GhostButton({ children, ...rest }, ref) {
  return (
    <button
      {...rest}
      ref={ref}
      className="min-h-[44px] rounded-lg border border-midnight/20 px-4 py-2 font-heading text-sm tracking-wide text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
});

export const DangerButton = forwardRef<
  HTMLButtonElement,
  { children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>
>(function DangerButton({ children, ...rest }, ref) {
  return (
    <button
      {...rest}
      ref={ref}
      className="min-h-[44px] rounded-lg border border-danger/40 px-4 py-2 font-heading text-sm tracking-wide text-danger transition hover:bg-danger/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
});

export function ErrorBanner({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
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

export function SuccessBanner({ message }: { message: string }) {
  return (
    <p role="status" className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
      {message}
    </p>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">{children}</div>;
}

export function PageHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="font-heading text-2xl text-midnight">{title}</h1>
      {subtitle ? <p className="mt-1 text-sm text-midnight/60">{subtitle}</p> : null}
    </div>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-midnight/20 px-6 py-10 text-center">
      <p className="font-heading text-base text-midnight">{title}</p>
      <p className="mt-1 text-sm text-midnight/60">{message}</p>
    </div>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <p className="px-1 py-10 text-center text-sm text-midnight/60">{label}</p>;
}

export function StatusPill({
  on,
  onLabel,
  offLabel,
}: {
  on: boolean;
  onLabel: string;
  offLabel: string;
}) {
  return (
    <span
      className={`inline-flex min-h-[28px] items-center rounded-full px-3 py-1 text-xs font-heading tracking-wide ${
        on ? "bg-violet/15 text-violet" : "bg-midnight/10 text-midnight/60"
      }`}
    >
      {on ? onLabel : offLabel}
    </span>
  );
}
