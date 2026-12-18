"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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
import { EmptyState, ErrorBanner, GhostButton, LoadingState } from "../_components/ui";
import { StatusBadge } from "./_components/status-badge";

const STATUS_FILTERS: { value: "" | ProductStatus; label: string }[] = [
  { value: "", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "scheduled", label: "Scheduled" },
];

function productTitle(product: AdminProduct): string {
  return product.titleEn?.trim() || product.titleBn?.trim() || product.slug;
}

export default function ProductsListPage() {
  const { accessToken } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"" | ProductStatus>("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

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
        if (cancelled) return;
        setProducts(result);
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl text-midnight">Products</h1>
          <p className="mt-1 text-sm text-midnight/70">Search, filter and manage the product catalog.</p>
        </div>
        <Link
          href="/products/new"
          className="inline-flex min-h-[44px] items-center rounded-lg bg-deep-orchid px-6 py-3 font-heading text-sm tracking-wide text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          + New product
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by title or slug…"
          aria-label="Search products"
          className="min-h-[44px] flex-1 rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40 sm:flex-none sm:min-w-[260px]"
        />
        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          aria-label="Filter by category"
          className="min-h-[44px] rounded-lg border border-midnight/15 bg-white px-4 py-3 text-base text-midnight outline-none transition focus-visible:border-deep-orchid focus-visible:ring-2 focus-visible:ring-deep-orchid/40"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nameEn || c.nameBn}
            </option>
          ))}
        </select>
        <div className="flex gap-2" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value || "all"}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              aria-pressed={statusFilter === f.value}
              className={`min-h-[44px] rounded-lg border px-4 py-2 font-heading text-sm tracking-wide transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
                statusFilter === f.value
                  ? "border-deep-orchid bg-deep-orchid/10 text-deep-orchid"
                  : "border-midnight/15 text-midnight hover:border-deep-orchid/50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? <LoadingState label="Loading products…" /> : null}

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
            products.length === 0
              ? "Create the first product to get started."
              : "Try a different search term, category or status."
          }
        />
      ) : null}

      {!loading && !error && visibleProducts.length > 0 ? (
        <ul className="divide-y divide-midnight/10 rounded-lg border border-midnight/10 bg-white">
          {visibleProducts.map((product) => (
            <li key={product.id}>
              <Link
                href={`/products/${product.id}`}
                className="flex min-h-[64px] flex-col gap-2 px-4 py-4 transition hover:bg-petal focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-deep-orchid sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-heading text-base text-midnight">{productTitle(product)}</p>
                  <p className="truncate text-xs text-midnight/50">
                    /{product.slug} · {categoryName(product.categoryId)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {product.featured ? (
                    <span className="inline-flex min-h-[28px] items-center rounded-full bg-violet/10 px-3 py-1 font-heading text-xs tracking-wide text-violet">
                      Bestseller
                    </span>
                  ) : null}
                  <StatusBadge status={product.status} />
                  <span className="text-sm text-deep-orchid">Edit →</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
