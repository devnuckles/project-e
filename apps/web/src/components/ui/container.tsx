import type { ReactNode } from "react";

/** docs/design-system.md — the storefront's one max-width/gutter rule. Replaces one-off `mx-auto max-w-* px-4` combinations. */
export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-5xl px-4 ${className}`}>{children}</div>;
}

/** A page/home section's vertical rhythm + heading — consistent spacing between "New arrivals", "Best sellers", etc. */
export function Section({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`py-10 sm:py-14 ${className}`}>
      <Container>
        {title ? (
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className="font-heading text-xl text-midnight sm:text-2xl">{title}</h2>
            {action}
          </div>
        ) : null}
        {children}
      </Container>
    </section>
  );
}
