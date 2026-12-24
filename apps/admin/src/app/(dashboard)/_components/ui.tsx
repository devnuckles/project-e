"use client";

// Shared presentational pieces for every screen under the (dashboard) group
// (docs/design-system.md). Semantic theme tokens only — the admin theme is
// fixed and neutral; `primary` is reserved for the main action on a screen.
import Link from "next/link";
import { forwardRef, useEffect, useRef, useState } from "react";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { Icon } from "./icons";

/**
 * Keeps an element mounted through its exit animation. `visible` flips one
 * frame after mount (so the enter transition runs) and back before unmount.
 * Shared timings: enter 200–250ms ease-out, exit 150ms ease-in.
 */
export function usePresence(open: boolean, exitMs = 150): { mounted: boolean; visible: boolean } {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      const raf = requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const timer = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [open, exitMs]);
  return { mounted, visible };
}

function Spinner() {
  return (
    <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
    </span>
  );
}

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const CONTROL =
  "min-h-[44px] w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 aria-[invalid=true]:border-destructive";
const LABEL = "text-sm font-medium text-foreground";

function FieldMessages({ hint, error }: { hint?: string; error?: string }) {
  if (error) {
    return (
      <span className="text-xs text-destructive" role="alert">
        {error}
      </span>
    );
  }
  return hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null;
}

export function Field({
  label,
  error,
  hint,
  ...inputProps
}: { label: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-left">
      <span className={LABEL}>{label}</span>
      <input {...inputProps} aria-invalid={error ? true : undefined} className={CONTROL} />
      <FieldMessages hint={hint} error={error} />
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
        className="mt-0.5 h-5 w-5 shrink-0 rounded border-input accent-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50"
      />
      <span className="flex flex-col gap-0.5">
        <span className={LABEL}>{label}</span>
        {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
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
      <span className={LABEL}>{label}</span>
      <select {...selectProps} aria-invalid={error ? true : undefined} className={CONTROL}>
        {children}
      </select>
      <FieldMessages error={error} />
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
      <span className={LABEL}>{label}</span>
      <textarea
        {...textareaProps}
        aria-invalid={error ? true : undefined}
        rows={textareaProps.rows ?? 3}
        className={`${CONTROL} min-h-[88px]`}
      />
      <FieldMessages hint={hint} error={error} />
    </label>
  );
}

const BUTTON_BASE = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-[background-color,border-color,color,transform,opacity] duration-150 active:scale-[0.97] ${FOCUS} disabled:pointer-events-none disabled:opacity-50`;

export const BUTTON_CLASSES = {
  primary: `${BUTTON_BASE} bg-primary px-5 text-primary-foreground shadow-sm hover:bg-primary-hover`,
  secondary: `${BUTTON_BASE} border border-border bg-card text-foreground shadow-sm hover:bg-muted`,
  danger: `${BUTTON_BASE} border border-destructive/30 bg-card text-destructive hover:bg-destructive/10`,
  ghost: `${BUTTON_BASE} text-foreground hover:bg-muted`,
} as const;

export const PrimaryButton = forwardRef<
  HTMLButtonElement,
  { children: ReactNode; pending?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>
>(function PrimaryButton({ children, pending, className = "", ...rest }, ref) {
  return (
    <button
      {...rest}
      ref={ref}
      disabled={rest.disabled || pending}
      aria-busy={pending || undefined}
      className={`relative ${BUTTON_CLASSES.primary} ${className}`}
    >
      <span className={`inline-flex items-center gap-2 ${pending ? "invisible" : ""}`}>{children}</span>
      {pending ? (
        <>
          <Spinner />
          <span className="sr-only">Please wait…</span>
        </>
      ) : null}
    </button>
  );
});

export const GhostButton = forwardRef<HTMLButtonElement, { children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>>(
  function GhostButton({ children, className = "", ...rest }, ref) {
    return (
      <button {...rest} ref={ref} className={`${BUTTON_CLASSES.secondary} ${className}`}>
        {children}
      </button>
    );
  }
);

export const DangerButton = forwardRef<HTMLButtonElement, { children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>>(
  function DangerButton({ children, className = "", ...rest }, ref) {
    return (
      <button {...rest} ref={ref} className={`${BUTTON_CLASSES.danger} ${className}`}>
        {children}
      </button>
    );
  }
);

export function LinkButton({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof BUTTON_CLASSES;
  className?: string;
}) {
  return (
    <Link href={href} className={`${BUTTON_CLASSES[variant]} ${className}`}>
      {children}
    </Link>
  );
}

/** Square icon-only button (reorder arrows, row actions). The disabled state is visibly muted, not just inert. */
export function IconButton({
  label,
  children,
  className = "",
  ...rest
}: { label: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-muted ${FOCUS} disabled:cursor-not-allowed disabled:border-transparent disabled:bg-muted disabled:text-muted-foreground/50 ${className}`}
    >
      {children}
    </button>
  );
}

function Banner({ tone, role, message }: { tone: "error" | "info" | "success"; role?: string; message: ReactNode }) {
  const tones = {
    error: "border-destructive/30 bg-destructive/10 text-destructive",
    info: "border-border bg-muted text-foreground",
    success: "border-success/30 bg-success/10 text-success",
  } as const;
  return (
    <div role={role} className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-left text-sm ${tones[tone]}`}>
      {tone === "error" ? <Icon name="alert" className="mt-0.5 h-4 w-4" /> : null}
      <div className="min-w-0">{message}</div>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return <Banner tone="error" role="alert" message={message} />;
}

export function InfoBanner({ message }: { message: ReactNode }) {
  return <Banner tone="info" message={message} />;
}

export function SuccessBanner({ message }: { message: string }) {
  return <Banner tone="success" role="status" message={message} />;
}

export function Panel({
  children,
  title,
  description,
  actions,
  className = "",
  flush = false,
}: {
  children: ReactNode;
  title?: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  /** No inner padding (tables that run edge to edge). */
  flush?: boolean;
}) {
  return (
    <section className={`min-w-0 rounded-2xl bg-card shadow-sm ring-1 ring-foreground/5 ${className}`}>
      {title ? (
        <header className={`flex flex-wrap items-start justify-between gap-3 px-6 pt-5 ${flush ? "pb-3" : "pb-0"}`}>
          <div className="min-w-0">
            <h2 className="font-heading text-[15px] font-semibold text-foreground">{title}</h2>
            {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={flush ? "" : title ? "px-6 pb-6 pt-4" : "p-6"}>{children}</div>
    </section>
  );
}

export function PageHeading({
  title,
  subtitle,
  actions,
  breadcrumb,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  breadcrumb?: readonly Crumb[];
}) {
  return (
    <div className="mb-6">
      {breadcrumb ? <Breadcrumb items={breadcrumb} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
          {subtitle ? <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export type Crumb = { label: string; href?: string };

export function Breadcrumb({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1">
            {index > 0 ? <Icon name="chevronRight" className="h-3.5 w-3.5" /> : null}
            {item.href ? (
              <Link href={item.href} className={`rounded hover:text-foreground ${FOCUS}`}>
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-foreground/[0.03] px-6 py-12 text-center">
      <p className="font-heading text-base font-semibold text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-md bg-muted ${className}`} />;
}

/** Placeholder rows shaped like a table/list so the layout doesn't jump when data arrives. */
export function LoadingState({ label = "Loading…", rows = 5 }: { label?: string; rows?: number }) {
  return (
    <div role="status" aria-label={label} className="space-y-3 py-2">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-3.5 w-16 sm:block" />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export type BadgeTone = "neutral" | "success" | "warning" | "destructive" | "info";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-muted text-muted-foreground ring-border",
  success: "bg-success/10 text-success ring-success/20",
  warning: "bg-warning/20 text-warning-foreground ring-warning/40",
  destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  info: "bg-foreground/5 text-foreground ring-foreground/10",
};

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, BadgeTone> = {
  pending_confirmation: "warning",
  confirmed: "info",
  packed: "info",
  dispatched: "info",
  delivered: "success",
  cancelled: "neutral",
  refused: "destructive",
  exchange: "warning",
  published: "success",
  draft: "neutral",
  scheduled: "info",
  archived: "neutral",
  active: "success",
  inactive: "neutral",
  in_stock: "success",
  low_stock: "warning",
  out_of_stock: "destructive",
};

function humanize(value: string): string {
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Maps an order/product/stock status string to a consistent tone across every screen. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{label ?? humanize(status)}</Badge>;
}

export function StatusPill({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  return <Badge tone={on ? "success" : "neutral"}>{on ? onLabel : offLabel}</Badge>;
}

/**
 * KPI tile: label, value, optional delta pill. Explanations go in the
 * `title` tooltip, not a sentence under every number. `tone` flags a real
 * problem (amber/red) and always comes with an icon, never colour alone.
 */
export function StatCard({
  label,
  value,
  hint,
  delta,
  href,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  delta?: ReactNode;
  href?: string;
  tone?: "neutral" | "warning" | "destructive" | "success";
}) {
  const toneText = {
    neutral: "text-foreground",
    warning: "text-foreground",
    destructive: "text-destructive",
    success: "text-success",
  }[tone];
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
          {tone === "warning" || tone === "destructive" ? (
            <Icon name="alert" className={`h-4 w-4 shrink-0 ${tone === "warning" ? "text-warning" : "text-destructive"}`} />
          ) : null}
          <span className="truncate">{label}</span>
        </p>
        {href ? <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" /> : null}
      </div>
      <p className={`mt-2 font-heading text-[28px] font-semibold leading-none tabular-nums tracking-tight ${toneText}`}>{value}</p>
      {delta ? <div className="mt-3 text-xs text-muted-foreground">{delta}</div> : null}
    </>
  );
  const classes = "group relative block min-w-0 rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/5 sm:p-6";
  return href ? (
    <Link href={href} title={hint} className={`${classes} transition-[box-shadow,transform] duration-150 hover:shadow-md active:scale-[0.99] ${FOCUS}`}>
      {body}
    </Link>
  ) : (
    <div title={hint} className={classes}>
      {body}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: readonly { value: T; label: string; badge?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ x: number; w: number } | null>(null);

  // Sliding underline: a 1px-wide bar moved with translateX and scaleX only
  // (transform, never layout properties), re-measured on resize.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const selected = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (selected) setIndicator({ x: selected.offsetLeft, w: selected.offsetWidth });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [value, tabs.length]);

  return (
    <div ref={listRef} role="tablist" aria-label={label} className="relative flex gap-1 border-b border-border">
      {tabs.map((tab) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.value)}
            className={`inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1.5 px-2 text-sm transition-colors duration-150 sm:flex-none sm:px-3 ${FOCUS} ${
              selected ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="truncate">{tab.label}</span>
            {tab.badge ? <span className="hidden sm:inline-flex">{tab.badge}</span> : null}
          </button>
        );
      })}
      {indicator ? (
        <span
          aria-hidden="true"
          className="absolute -bottom-px left-0 h-0.5 w-px origin-left bg-foreground transition-transform duration-200 ease-out"
          style={{ transform: `translateX(${indicator.x}px) scaleX(${indicator.w})` }}
        />
      ) : null}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 pt-4">
      <p className="text-sm text-muted-foreground tabular-nums">
        Page {page} of {totalPages}
      </p>
      <div className="flex gap-2">
        <button type="button" className={BUTTON_CLASSES.secondary} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </button>
        <button
          type="button"
          className={BUTTON_CLASSES.secondary}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}

/** Bottom-pinned bar for a form's save action, visible while the page scrolls. */
export function StickyActionBar({ children, message }: { children: ReactNode; message?: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-border bg-card/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {message ? <div className="mr-auto text-sm text-muted-foreground">{message}</div> : null}
        {children}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const { mounted, visible } = usePresence(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Close"
        className={`absolute inset-0 bg-inverse/50 transition-opacity ${visible ? "opacity-100 duration-[250ms] ease-out" : "opacity-0 duration-150 ease-in"}`}
        onClick={onClose}
      />
      <div
        className={`absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-card shadow-xl transition-transform ${
          visible ? "translate-x-0 duration-[250ms] ease-out" : "translate-x-full duration-150 ease-in"
        }`}
      >
        <header className="flex h-16 items-center justify-between border-b border-border px-5">
          <h2 className="font-heading text-base font-semibold text-foreground">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted ${FOCUS}`}
          >
            <Icon name="close" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

/**
 * Short-lived confirmation announced to screen readers. Returns [element, show].
 * Success toasts auto-dismiss after 4s; error toasts stay until closed.
 * Slides in from the top-right on desktop, from the bottom on phones.
 */
export function useToast(): [ReactNode, (message: string, tone?: "success" | "error") => void] {
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error"; id: number } | null>(null);
  const [open, setOpen] = useState(false);
  const { mounted, visible } = usePresence(open);

  useEffect(() => {
    if (!toast || toast.tone === "error") return;
    const timer = window.setTimeout(() => setOpen(false), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const element = (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4 sm:bottom-auto sm:top-20 sm:justify-end sm:px-6"
    >
      {toast && mounted ? (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium shadow-lg transition-[opacity,transform] ${
            toast.tone === "success" ? "bg-inverse text-inverse-foreground" : "bg-destructive text-destructive-foreground"
          } ${visible ? "translate-y-0 opacity-100 duration-200 ease-out sm:translate-x-0" : "translate-y-2 opacity-0 duration-150 ease-in sm:translate-x-4 sm:translate-y-0"}`}
        >
          {toast.message}
          {toast.tone === "error" ? (
            <button type="button" aria-label="Dismiss" onClick={() => setOpen(false)} className={`-mr-1 rounded p-1 opacity-80 hover:opacity-100 ${FOCUS}`}>
              <Icon name="close" className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return [
    element,
    (message, tone = "success") => {
      setToast({ message, tone, id: Date.now() });
      setOpen(true);
    },
  ];
}

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  /** Hidden in the mobile card layout (secondary detail). */
  hideOnMobile?: boolean;
  className?: string;
};

/**
 * Data table with a sticky header and whole-row links. Below `md` each row
 * collapses to a stacked card (first column as the title) so nothing scrolls
 * sideways on a phone.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  rowHref,
  caption,
  leading,
  leadingHeader,
}: {
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string;
  caption: string;
  /** Optional control cell (e.g. a selection checkbox) kept outside the row link. */
  leading?: (row: T) => ReactNode;
  leadingHeader?: ReactNode;
}) {
  const [first, ...rest] = columns;
  return (
    <div className="min-w-0 rounded-2xl bg-card shadow-sm ring-1 ring-foreground/5">
      <table className="hidden w-full border-collapse text-sm md:table">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-16 z-10 bg-card/95 backdrop-blur">
          <tr>
            {leading ? (
              <th scope="col" className="h-10 w-12 border-b border-border px-4 text-left">
                {leadingHeader ?? <span className="sr-only">Select</span>}
              </th>
            ) : null}
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`h-10 border-b border-border px-4 text-xs font-medium text-muted-foreground ${
                  column.align === "right" ? "text-right" : "text-left"
                } ${column.className ?? ""}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => {
            const href = rowHref?.(row);
            return (
              <tr
                key={rowKey(row)}
                className="group border-b border-border transition-colors duration-150 last:border-0 hover:bg-foreground/[0.03] motion-safe:animate-[qe-fade_200ms_ease-out_backwards]"
                style={rowIndex < 10 ? { animationDelay: `${rowIndex * 20}ms` } : undefined}
              >
                {leading ? <td className="w-12 px-4 py-2 align-middle">{leading(row)}</td> : null}
                {columns.map((column, index) => (
                  <td
                    key={column.key}
                    className={`h-11 px-4 py-2 align-middle text-foreground ${column.align === "right" ? "text-right tabular-nums" : ""} ${
                      column.className ?? ""
                    }`}
                  >
                    {href && index === 0 ? (
                      <Link href={href} className={`font-medium text-foreground hover:text-primary ${FOCUS} rounded`}>
                        {column.cell(row)}
                      </Link>
                    ) : (
                      column.cell(row)
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>

      <ul className="divide-y divide-border md:hidden" aria-label={caption}>
        {rows.map((row) => {
          const href = rowHref?.(row);
          const content = (
            <>
              <div className="min-w-0 font-medium text-foreground">{first ? first.cell(row) : null}</div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                {rest
                  .filter((column) => !column.hideOnMobile)
                  .map((column) => (
                    <div key={column.key} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{column.header}</dt>
                      <dd className={`min-w-0 break-words text-foreground ${column.align === "right" ? "tabular-nums" : ""}`}>
                        {column.cell(row)}
                      </dd>
                    </div>
                  ))}
              </dl>
            </>
          );
          const lead = leading?.(row);
          return (
            <li key={rowKey(row)} className="flex items-start">
              {leading ? <div className="shrink-0 py-3.5 pl-4">{lead}</div> : null}
              {href ? (
                <Link href={href} className={`block min-w-0 flex-1 px-4 py-3.5 active:bg-muted ${FOCUS}`}>
                  {content}
                </Link>
              ) : (
                <div className="min-w-0 flex-1 px-4 py-3.5">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
