/**
 * specs/merchandising.md #5: exactly three short, text-only claims, matching
 * the PRD's named three — no invented icons/stats beyond what's already
 * true of this business (AGENTS.md: no fake reviews or stats).
 */
const TRUST_ITEMS = ["QC passed", "Cash on delivery", "Size exchange"] as const;

export function TrustStrip() {
  return (
    <ul className="grid grid-cols-1 gap-3 border-y border-midnight/10 bg-petal px-4 py-5 sm:grid-cols-3">
      {TRUST_ITEMS.map((item) => (
        <li key={item} className="text-center font-heading text-sm tracking-wide text-midnight">
          {item}
        </li>
      ))}
    </ul>
  );
}
