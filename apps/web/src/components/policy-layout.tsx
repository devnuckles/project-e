import type { ReactNode } from "react";

/**
 * Shared chrome for the static policy/trust pages (About, QC, size guide,
 * delivery, returns, privacy, terms, contact) — one consistent container,
 * heading style and prose rhythm instead of each page inventing its own.
 */
export function PolicyLayout({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-heading text-3xl text-midnight">{title}</h1>
      {intro ? <p className="mt-3 text-base text-midnight/70">{intro}</p> : null}
      <div className="prose-policy mt-8 flex flex-col gap-8">{children}</div>
    </main>
  );
}

export function PolicySection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-xl text-midnight">{heading}</h2>
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-midnight/80">{children}</div>
    </section>
  );
}

/** Clearly-marked stand-in for a genuine business fact not available at build time (trade licence #, exact dates, etc.) — never a fabricated value. */
export function Placeholder({ children }: { children: ReactNode }) {
  return (
    <span className="rounded bg-petal px-1.5 py-0.5 font-medium text-midnight ring-1 ring-inset ring-deep-orchid/30">
      {children}
    </span>
  );
}
