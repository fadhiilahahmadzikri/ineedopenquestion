import { Skeleton } from '@/shared/ui/skeleton';

export function AdminPageHeaderSkeleton({ hasAction = true }: { hasAction?: boolean }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56 rounded-lg" />
        <Skeleton className="h-4 w-80 max-w-[75vw]" />
      </div>
      {hasAction ? (
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-28 rounded-xl max-md:h-11" />
          <Skeleton className="size-10 rounded-xl max-md:size-11" />
        </div>
      ) : null}
    </div>
  );
}

export function AdminKpiGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex min-w-0 items-center gap-3 rounded-xl border border-border/65 bg-card p-3 shadow-[var(--shadow-clerk-card)]"
        >
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Unified toolbar skeleton matching the fluid search input + compact icon Facet trigger
 * (and optional right-aligned actions).
 */
export function AdminFilterToolbarSkeleton({
  hasTrailingAction = true,
}: {
  hasTrailingAction?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Skeleton className="h-10 min-w-0 flex-1 rounded-xl max-md:h-11" />
      <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
      {hasTrailingAction ? (
        <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
      ) : null}
    </div>
  );
}
