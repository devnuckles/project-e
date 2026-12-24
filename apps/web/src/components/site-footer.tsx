import Link from "next/link";
import { Container } from "./ui/container";

// PRD "Required pages" + "Business details" (docs/PRD.md lines ~142-143):
// every policy/trust page gets a footer link, plus a business-details line
// per the Digital Commerce Operation Guidelines. English-only content for
// now (see each page's own docblock) — Bangla is a known gap, not built here.
const FOOTER_LINKS = [
  { href: "/track", label: "Track order" },
  { href: "/about", label: "About" },
  { href: "/qc", label: "How QC works" },
  { href: "/size-guide", label: "Size guide" },
  { href: "/delivery", label: "Delivery" },
  { href: "/returns", label: "Returns & exchange" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/contact", label: "Contact" },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-midnight/10 bg-petal">
      <Container className="flex flex-col gap-6 py-10 text-sm text-midnight/70">
        <p>Queen&rsquo;s Export — export-quality women&rsquo;s wear, made in Bangladesh.</p>

        <nav aria-label="Policies">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-[44px] items-center font-medium text-midnight/70 underline-offset-2 hover:text-deep-orchid hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="border-t border-midnight/10 pt-4 text-xs text-midnight/50">
          Trade licence:{" "}
          <span className="rounded bg-white px-1.5 py-0.5 font-medium text-midnight ring-1 ring-inset ring-deep-orchid/30">
            [Trade licence number — add in Settings]
          </span>
          {" · "}Business ID:{" "}
          <span className="rounded bg-white px-1.5 py-0.5 font-medium text-midnight ring-1 ring-inset ring-deep-orchid/30">
            [Business ID — add in Settings]
          </span>
          {" · "}Contact:{" "}
          <span className="rounded bg-white px-1.5 py-0.5 font-medium text-midnight ring-1 ring-inset ring-deep-orchid/30">
            [Contact phone/email — add in Settings]
          </span>
        </p>
      </Container>
    </footer>
  );
}
