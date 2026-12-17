import Link from "next/link";

interface PaginationNavProps {
  page: number;
  totalPages: number;
  basePath: string;
  /** Filter/sort params to preserve across page links; falsy values are dropped. */
  searchParams: Record<string, string | undefined>;
}

function buildHref(basePath: string, searchParams: Record<string, string | undefined>, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/**
 * Simple page-number pagination via plain links (no client JS, no infinite
 * scroll) — GET /catalog/products returns its whole filtered result set with
 * no limit/offset/cursor in the contract (list-products.query.dto.ts), so
 * pagination here is a page of the already-fetched array, not a separate
 * network page. Documented first-pass simplification per the task brief.
 */
export function PaginationNav({ page, totalPages, basePath, searchParams }: PaginationNavProps) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-4 py-8">
      {page > 1 ? (
        <Link
          href={buildHref(basePath, searchParams, page - 1)}
          className="flex min-h-[44px] items-center rounded-md border border-midnight/20 px-4 text-sm font-medium text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          Previous
        </Link>
      ) : (
        <span className="flex min-h-[44px] items-center px-4 text-sm text-midnight/30">Previous</span>
      )}
      <span className="text-sm text-midnight/70">
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link
          href={buildHref(basePath, searchParams, page + 1)}
          className="flex min-h-[44px] items-center rounded-md border border-midnight/20 px-4 text-sm font-medium text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          Next
        </Link>
      ) : (
        <span className="flex min-h-[44px] items-center px-4 text-sm text-midnight/30">Next</span>
      )}
    </nav>
  );
}
