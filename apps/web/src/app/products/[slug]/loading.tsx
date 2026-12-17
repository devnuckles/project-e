export default function ProductLoading() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8" aria-busy="true" aria-live="polite">
      <div className="grid gap-8 md:grid-cols-2">
        <div className="aspect-[3/4] w-full animate-pulse rounded-md bg-petal" />
        <div className="flex flex-col gap-4">
          <div className="h-7 w-2/3 animate-pulse rounded bg-petal" />
          <div className="h-6 w-1/4 animate-pulse rounded bg-petal" />
          <div className="h-10 w-full animate-pulse rounded bg-petal" />
        </div>
      </div>
      <span className="sr-only">Loading product…</span>
    </main>
  );
}
