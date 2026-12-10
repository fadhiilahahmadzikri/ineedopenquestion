import type { ReactNode } from 'react';
import { Skeleton } from '@/shared/ui/skeleton';

export function AdminPageHeaderSkeleton({
  hasSubtitle = true,
  hasAction = true,
  fullWidthMobileAction = false,
  actionSlot,
}: {
  hasSubtitle?: boolean;
  hasAction?: boolean;
  fullWidthMobileAction?: boolean;
  actionSlot?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-2">
        <Skeleton className="h-7 w-52 max-w-[70vw] rounded-lg" />
        {hasSubtitle ? <Skeleton className="h-4 w-80 max-w-[80vw]" /> : null}
      </div>
      {actionSlot ? (
        actionSlot
      ) : hasAction ? (
        fullWidthMobileAction ? (
          <Skeleton className="h-10 w-full rounded-xl max-md:h-11 sm:w-36" />
        ) : (
          <div className="flex items-center gap-2">
            <Skeleton className="size-10 rounded-xl max-md:size-11" />
          </div>
        )
      ) : null}
    </div>
  );
}

export function AdminKpiGridSkeleton({
  count = 4,
  layout = 'grid',
}: {
  count?: number;
  layout?: 'grid' | 'bento-interview';
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={
            layout === 'bento-interview' && idx < 2
              ? 'col-span-2 flex min-w-0 items-center gap-3 rounded-xl border border-border/65 bg-card p-3 shadow-[var(--shadow-clerk-card)] lg:col-span-1'
              : 'flex min-w-0 items-center gap-3 rounded-xl border border-border/65 bg-card p-3 shadow-[var(--shadow-clerk-card)]'
          }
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
 * Unified toolbar skeleton matching fluid search input + compact icon Facet trigger
 * plus optional trailing actions slot.
 */
export function AdminFilterToolbarSkeleton({
  hasFacet = true,
  hasTrailingAction = true,
  trailingActions,
}: {
  hasFacet?: boolean;
  hasTrailingAction?: boolean;
  trailingActions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex min-w-[140px] flex-1 items-center gap-2">
        <Skeleton className="h-10 min-w-0 flex-1 rounded-xl max-md:h-11 sm:max-w-sm" />
        {hasFacet ? <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" /> : null}
      </div>
      {trailingActions ? (
        <div className="flex shrink-0 items-center gap-2">{trailingActions}</div>
      ) : hasTrailingAction ? (
        <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
      ) : null}
    </div>
  );
}
