export default function ProductsLoading() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8" aria-busy="true" aria-live="polite">
      <div className="h-8 w-32 animate-pulse rounded bg-petal" />
      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <div className="aspect-[3/4] w-full animate-pulse rounded-md bg-petal" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-petal" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-petal" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading products…</span>
    </main>
  );
}
