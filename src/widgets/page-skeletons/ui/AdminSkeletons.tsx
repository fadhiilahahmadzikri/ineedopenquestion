import { Card } from '@/shared/ui/card';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Skeleton } from '@/shared/ui/skeleton';
import { TableCard, TableCardFooter } from '@/shared/ui/table';
import { TableSkeleton } from '@/shared/ui/table-skeleton';
import {
  AdminFilterToolbarSkeleton,
  AdminKpiGridSkeleton,
  AdminPageHeaderSkeleton,
} from './SkeletonBlocks';

export function AdminGenericSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat halaman admin"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton hasSubtitle={false} hasAction={false} />
      <GroupedSection>
        <GroupedList>
          {Array.from({ length: 4 }).map((_, idx) => (
            <GroupedListItem key={idx} className="flex items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-5 w-64 max-w-[70vw]" />
                <Skeleton className="h-3.5 w-80 max-w-full" />
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Skeleton className="h-6 w-20 rounded-md" />
                <Skeleton className="size-9 rounded-lg max-md:size-10" />
              </div>
            </GroupedListItem>
          ))}
        </GroupedList>
      </GroupedSection>
    </div>
  );
}

export function AdminInterviewsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat daftar wawancara"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton hasSubtitle={false} hasAction={false} />

      <AdminFilterToolbarSkeleton
        trailingActions={
          <>
            <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
            <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
          </>
        }
      />

      <TableCard>
        <GroupedList className="rounded-none bg-transparent p-0 ring-0 shadow-none">
          {Array.from({ length: 3 }).map((_, idx) => (
            <GroupedListItem key={idx} className="space-y-3.5 p-4 sm:p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                <Skeleton className="h-5 w-60 max-w-[75vw]" />
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                  <Skeleton className="h-5.5 w-16 rounded-md" />
                  <Skeleton className="h-5.5 w-20 rounded-md" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {Array.from({ length: 5 }).map((__, tileIdx) => (
                  <div
                    key={tileIdx}
                    className="flex min-w-0 items-center gap-3 rounded-xl border border-border/65 bg-muted/20 p-3 shadow-[var(--shadow-clerk-card)]"
                  >
                    <Skeleton className="size-10 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border/50 pt-3">
                <Skeleton className="h-10 w-24 rounded-xl max-md:h-11" />
                <Skeleton className="size-10 rounded-xl max-md:size-11" />
              </div>
            </GroupedListItem>
          ))}
        </GroupedList>

        <TableCardFooter className="sm:px-5">
          <Skeleton className="h-4 w-48" />
          <div className="flex items-center gap-1.5">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
          </div>
        </TableCardFooter>
      </TableCard>
    </div>
  );
}

export function AdminInterviewDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat detail wawancara"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6"
    >
      <div className="-mx-4 bg-background px-4 md:-mx-6 md:px-6">
        <div className="flex h-14 items-center justify-between gap-3">
          <Skeleton className="h-7 w-72 max-w-[65vw] rounded-lg" />
          <Skeleton className="h-6 w-20 rounded-md" />
        </div>
      </div>

      <AdminKpiGridSkeleton count={4} />

      <AdminFilterToolbarSkeleton
        trailingActions={
          <>
            <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
            <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
            <Skeleton className="h-10 w-24 shrink-0 rounded-xl max-md:h-11" />
            <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
          </>
        }
      />

      <TableSkeleton columns={5} rows={6} mobileVisibleColumns={[0, 1, 4]} hasFooter />
    </div>
  );
}

export function AdminInterviewBuilderSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat editor wawancara"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6"
    >
      <div className="-mx-4 bg-background px-4 md:-mx-6 md:px-6">
        <div className="flex h-14 items-center justify-between gap-3">
          <Skeleton className="h-7 w-56 max-w-[70vw] rounded-lg" />
          <Skeleton className="size-11 rounded-xl lg:hidden" />
        </div>
      </div>

      <Skeleton className="-mt-3 h-4 w-96 max-w-full" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_296px]">
        <div className="min-w-0 space-y-4">
          <div className="flex items-center gap-2 overflow-hidden py-1">
            <Skeleton className="h-9 w-32 shrink-0 rounded-xl" />
            <Skeleton className="size-3.5 shrink-0 rounded-sm" />
            <Skeleton className="h-9 w-36 shrink-0 rounded-xl" />
            <Skeleton className="size-3.5 shrink-0 rounded-sm" />
            <Skeleton className="h-9 w-36 shrink-0 rounded-xl" />
          </div>

          <Card variant="tray" className="p-1.5">
            <div className="space-y-4 rounded-xl bg-card p-4 ring-1 ring-border/75 sm:p-5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              ))}
            </div>
          </Card>
        </div>

        <aside className="hidden space-y-4 lg:block">
          <Card variant="tray" size="sm" className="p-1.5">
            <div className="space-y-3 rounded-xl bg-card p-3.5 ring-1 ring-border/75">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-9 w-full rounded-xl" />
            </div>
          </Card>
          <Card variant="tray" size="sm" className="p-1.5">
            <div className="space-y-3 rounded-xl bg-card p-3.5 ring-1 ring-border/75">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export function AdminSessionsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat daftar jawaban masuk"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton hasSubtitle={false} hasAction={false} />
      <AdminFilterToolbarSkeleton
        trailingActions={
          <>
            <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
            <Skeleton className="size-10 shrink-0 rounded-xl max-md:size-11" />
            <Skeleton className="hidden h-10 w-28 shrink-0 rounded-xl md:block" />
            <Skeleton className="size-11 shrink-0 rounded-xl md:hidden" />
          </>
        }
      />
      <TableSkeleton columns={6} rows={7} mobileVisibleColumns={[0, 1, 5]} hasFooter />
    </div>
  );
}

export function AdminSessionDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat detail jawaban sesi"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-7 w-72 max-w-[65vw] rounded-lg" />
            <div className="flex flex-wrap items-center gap-1.5">
              <Skeleton className="h-5.5 w-16 rounded-md" />
              <Skeleton className="h-5.5 w-36 rounded-md" />
            </div>
          </div>
          <Skeleton className="h-4 w-48 max-w-full" />
        </div>

        <div className="flex w-full items-center gap-3.5 rounded-xl border border-border/65 bg-card p-3 shadow-[var(--shadow-clerk-card)] lg:w-auto lg:min-w-64 lg:shrink-0">
          <Skeleton className="size-14 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-28" />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Skeleton className="h-10 min-w-[160px] flex-1 rounded-xl max-md:h-11" />
        <div className="flex shrink-0 items-center gap-2">
          <Skeleton className="size-10 rounded-xl max-md:size-11" />
          <Skeleton className="size-10 rounded-xl max-md:size-11" />
          <Skeleton className="size-10 rounded-xl max-md:size-11" />
        </div>
      </div>

      <GroupedSection>
        <GroupedList>
          {Array.from({ length: 3 }).map((_, idx) => (
            <GroupedListItem
              key={idx}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-stretch sm:gap-5 sm:p-5"
            >
              <Skeleton className="h-28 w-full shrink-0 rounded-xl sm:h-32 sm:w-32" />
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-1 items-start gap-3">
                    <Skeleton className="size-11 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-36" />
                      <Skeleton className="h-5 w-4/5" />
                    </div>
                  </div>
                  <Skeleton className="size-9 shrink-0 rounded-xl max-md:size-11" />
                </div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                  <Skeleton className="h-8 w-16 shrink-0 rounded-md" />
                </div>
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            </GroupedListItem>
          ))}
        </GroupedList>
      </GroupedSection>
    </div>
  );
}
