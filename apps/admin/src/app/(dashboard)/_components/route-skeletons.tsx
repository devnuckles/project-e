import { Skeleton } from "./ui";

const SURFACE = "rounded-2xl bg-card shadow-sm ring-1 ring-foreground/5";

/** Instant feedback while a route's client bundle and data load. Shapes match the final screens. */
export function ListPageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-5">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-11 w-full max-w-xl" />
      <div className={`${SURFACE} p-2`}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex h-11 items-center gap-4 px-3">
            <Skeleton className="h-3.5 w-1/4" />
            <Skeleton className="hidden h-3.5 w-1/5 sm:block" />
            <Skeleton className="ml-auto h-3.5 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailPageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="mx-auto flex w-full max-w-[1180px] flex-col gap-5">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className={`${SURFACE} h-72 p-6 lg:col-span-2`}>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-6 h-40 w-full" />
        </div>
        <div className={`${SURFACE} h-72 p-6`}>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="mt-6 h-3.5 w-3/4" />
          <Skeleton className="mt-3 h-3.5 w-1/2" />
        </div>
      </div>
    </div>
  );
}

export function DashboardRouteSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard" className="flex flex-col gap-5">
      <div className="flex items-end justify-between">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-11 w-60 rounded-lg" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${SURFACE} p-5 sm:p-6`}>
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="mt-3 h-7 w-28" />
            <Skeleton className="mt-4 h-4 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
      <div className={`${SURFACE} p-6`}>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-6 h-[220px] w-full" />
      </div>
    </div>
  );
}
