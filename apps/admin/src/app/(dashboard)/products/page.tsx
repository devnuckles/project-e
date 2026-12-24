"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  ApiError,
  listAdminProducts,
  listCategories,
  type AdminProduct,
  type Category,
  type ProductStatus,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorBanner,
  GhostButton,
  LinkButton,
  LoadingState,
  PageHeading,
  Pagination,
  Tabs,
  type Column,
} from "../_components/ui";
import { StatusBadge } from "./_components/status-badge";

const PAGE_SIZE = 25;

const STATUS_FILTERS: readonly { value: "" | ProductStatus; label: string }[] = [
  { value: "", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "scheduled", label: "Scheduled" },
];

const CONTROL =
  "min-h-[44px] w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

function productTitle(product: AdminProduct): string {
  return product.titleEn?.trim() || product.titleBn?.trim() || product.slug;
}

function parseStatus(value: string | null): "" | ProductStatus {
  return value === "draft" || value === "published" || value === "scheduled" ? value : "";
}

export default function ProductsListPage() {
  const { accessToken } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const statusFilter = parseStatus(searchParams.get("status"));
  const categoryFilter = searchParams.get("category") ?? "";
  const search = searchParams.get("q") ?? "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (!("page" in changes)) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  useEffect(() => {
    if (searchInput.trim() === search) return;
    const timer = window.setTimeout(() => updateParams({ q: searchInput.trim() || null }), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, search, updateParams]);

  useEffect(() => {
    // Categories are a public read — fetched once, independent of the filtered
    // product list below (specs/catalog.md #8: fixed six R1 categories).
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    listAdminProducts(accessToken, {
      status: statusFilter || undefined,
      categoryId: categoryFilter || undefined,
    })
      .then((result) => {
        if (!cancelled) setProducts(result);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? copyForApiError(err, "catalog") : "Something went wrong, try again.");
        setProducts(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, statusFilter, categoryFilter, reloadToken]);

  const categoryName = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c.nameEn || c.nameBn]));
    return (categoryId: string) => byId.get(categoryId) ?? "—";
  }, [categories]);

  const visibleProducts = useMemo(() => {
    if (!products) return [];
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => [p.titleEn, p.titleBn, p.slug].some((v) => v?.toLowerCase().includes(q)));
  }, [products, search]);

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = visibleProducts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const columns: Column<AdminProduct>[] = [
    {
      key: "product",
      header: "Product",
      cell: (product) => {
        const title = productTitle(product);
        return (
          <span className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted font-heading text-sm font-semibold uppercase text-muted-foreground"
            >
              {title.charAt(0)}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold">{title}</span>
              <span className="truncate text-xs font-normal text-muted-foreground">/{product.slug}</span>
            </span>
          </span>
        );
      },
    },
    { key: "category", header: "Category", cell: (product) => categoryName(product.categoryId) },
    {
      key: "status",
      header: "Status",
      cell: (product) => (
        <span className="flex flex-wrap gap-1.5">
          <StatusBadge status={product.status} />
          {product.featured ? <Badge tone="info">Bestseller</Badge> : null}
        </span>
      ),
    },
    {
      key: "updated",
      header: "Updated",
      cell: (product) => <span className="tabular-nums text-muted-foreground">{dateFormat.format(new Date(product.updatedAt))}</span>,
      hideOnMobile: true,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Products"
        actions={<LinkButton href="/products/new">Add product</LinkButton>}
      />

      <div className="flex flex-col gap-3">
        <Tabs
          label="Filter by status"
          tabs={STATUS_FILTERS}
          value={statusFilter}
          onChange={(value) => updateParams({ status: value || null })}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search title or slug"
            aria-label="Search products"
            className={CONTROL}
          />
          <select
            value={categoryFilter}
            onChange={(event) => updateParams({ category: event.target.value || null })}
            aria-label="Filter by category"
            className={CONTROL}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameEn || c.nameBn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? <LoadingState label="Loading products…" rows={8} /> : null}

      {!loading && error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorBanner message={error} />
          <GhostButton type="button" onClick={() => setReloadToken((t) => t + 1)}>
            Try again
          </GhostButton>
        </div>
      ) : null}

      {!loading && !error && products && visibleProducts.length === 0 ? (
        <EmptyState
          title={products.length === 0 ? "No products yet" : "No products match your filters"}
          message={
            products.length === 0 ? "Create the first product to get started." : "Try a different search term, category or status."
          }
          action={products.length === 0 ? <LinkButton href="/products/new">Add product</LinkButton> : undefined}
        />
      ) : null}

      {!loading && !error && pageRows.length > 0 ? (
        <div>
          <p className="mb-2 text-sm tabular-nums text-muted-foreground">
            {visibleProducts.length} product{visibleProducts.length === 1 ? "" : "s"}
          </p>
          <DataTable
            caption="Products"
            columns={columns}
            rows={pageRows}
            rowKey={(product) => product.id}
            rowHref={(product) => `/products/${product.id}`}
          />
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={(next) => updateParams({ page: next > 1 ? String(next) : null })}
          />
        </div>
      ) : null}
    </div>
  );
}
