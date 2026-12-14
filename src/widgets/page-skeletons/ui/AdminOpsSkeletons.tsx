import { Card } from '@/shared/ui/card';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Skeleton } from '@/shared/ui/skeleton';
import { TableSkeleton } from '@/shared/ui/table-skeleton';
import { AdminGenericSkeleton } from './AdminSkeletons';
import { AdminFilterToolbarSkeleton, AdminPageHeaderSkeleton } from './SkeletonBlocks';

export function AdminSentInvitationsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat daftar undangan terkirim"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton hasAction={false} />
      <AdminFilterToolbarSkeleton hasTrailingAction={false} />
      <TableSkeleton columns={5} rows={7} mobileVisibleColumns={[0, 4]} hasFooter />
    </div>
  );
}

export function AdminTenantsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat daftar tenant"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton hasAction={false} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx} size="sm" className="p-4">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-32" />
            </div>
          </Card>
        ))}
      </div>
      <AdminFilterToolbarSkeleton hasTrailingAction={false} />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="flex flex-col justify-between gap-4 rounded-xl border border-border/65 bg-card p-4 md:flex-row md:items-center"
          >
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3.5 w-64 max-w-full" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-10 w-24 rounded-xl max-md:h-11" />
              <Skeleton className="h-10 w-24 rounded-xl max-md:h-11" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSystemSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat pemantauan sistem"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton fullWidthMobileAction />

      <GroupedSection>
        <GroupedList>
          <GroupedListItem className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Skeleton className="size-10 shrink-0 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3.5 w-64 max-w-full" />
              </div>
            </div>
            <Skeleton className="h-10 w-28 rounded-xl max-md:h-11" />
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx} size="sm" className="p-4">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          </Card>
        ))}
      </div>

      <AdminFilterToolbarSkeleton hasTrailingAction={false} />
      <TableSkeleton columns={4} rows={4} mobileVisibleColumns={[0, 3]} />
    </div>
  );
}

export function AdminArchiveSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat penyimpanan dan arsip"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <Card key={idx} variant="tray" className="p-1.5">
            <div className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-9 rounded-lg" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="size-8 rounded-lg" />
              </div>
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-2.5 w-full rounded-full" />
              <Skeleton className="h-3.5 w-32" />
            </div>
          </Card>
        ))}
      </div>
      <GroupedSection>
        <GroupedList>
          {Array.from({ length: 3 }).map((_, idx) => (
            <GroupedListItem key={idx} className="flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3.5 w-64 max-w-full" />
              </div>
              <Skeleton className="h-9 w-24 rounded-xl max-md:h-11" />
            </GroupedListItem>
          ))}
        </GroupedList>
      </GroupedSection>
    </div>
  );
}

export function AdminConnectorsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat konektor"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton />
      <GroupedSection>
        <GroupedList>
          {Array.from({ length: 2 }).map((_, idx) => (
            <GroupedListItem
              key={idx}
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <Skeleton className="size-10 shrink-0 rounded-xl" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3.5 w-64 max-w-full" />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Skeleton className="h-9 w-24 rounded-xl max-md:h-11" />
                <Skeleton className="size-9 rounded-xl max-md:size-11" />
              </div>
            </GroupedListItem>
          ))}
        </GroupedList>
      </GroupedSection>
      <GroupedSection>
        <GroupedList>
          <GroupedListItem className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Skeleton className="size-10 shrink-0 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-56 max-w-full" />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Skeleton className="h-9 w-24 rounded-xl max-md:h-11" />
              <Skeleton className="size-9 rounded-xl max-md:size-11" />
            </div>
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>
    </div>
  );
}

export function AdminSocialsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat tautan sosial media"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton
        actionSlot={<Skeleton className="hidden h-10 w-36 rounded-xl md:block" />}
      />
      <GroupedSection>
        <GroupedList>
          {Array.from({ length: 4 }).map((_, idx) => (
            <GroupedListItem key={idx} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3.5 w-56 max-w-full" />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Skeleton className="size-9 rounded-xl max-md:size-11" />
                <Skeleton className="size-9 rounded-xl max-md:size-11" />
              </div>
            </GroupedListItem>
          ))}
        </GroupedList>
      </GroupedSection>
    </div>
  );
}

export function AdminSettingsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat halaman pengaturan"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6"
    >
      <AdminPageHeaderSkeleton />
      <GroupedSection>
        <GroupedList>
          <GroupedListItem className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <Skeleton className="h-11 w-[72px] shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3.5 w-72 max-w-full" />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Skeleton className="h-5 w-8 rounded-full" />
              <Skeleton className="h-9 w-36 rounded-xl" />
            </div>
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>
    </div>
  );
}

export function SharedInvitationsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat undangan wawancara"
      className="flex min-h-dvh w-full flex-col bg-background"
    >
      <div className="border-b border-border/60">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 py-3.5 md:flex-row md:items-center md:justify-between">
          <Skeleton className="h-6 w-32 rounded-md" />
          <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row">
            <Skeleton className="h-11 w-full rounded-md md:h-9 md:w-44" />
            <Skeleton className="h-11 w-full rounded-md md:h-9 md:w-32" />
          </div>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:py-10">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <Skeleton className="size-12 rounded-2xl" />
          <Skeleton className="h-7 w-48 rounded-lg" />
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      </main>
    </div>
  );
}

export function AdminWorkspaceSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat pemilih workspace"
      className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center gap-6 px-4 py-10"
    >
      <div className="flex w-full items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="size-8 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-64" />
          </div>
        </div>
        <Skeleton className="h-9 w-24 rounded-xl" />
      </div>

      <Card variant="tray" className="w-full p-1.5">
        <div className="space-y-3 rounded-xl bg-card p-5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
          <Skeleton className="h-5 w-40" />
          <div className="space-y-2.5 pt-2">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-border/60 p-3"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-8 w-16 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}

/** Neutral centered card skeleton for root fallback and auth routes (`/sign-in`, `/sign-up`, `/admin/login`). */
export function AuthCardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat halaman"
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-4 py-10"
    >
      <Card variant="tray" className="w-full p-1.5">
        <div className="space-y-4 rounded-xl bg-card p-6 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
          <div className="flex flex-col items-center gap-2">
            <Skeleton className="size-10 rounded-xl" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-56" />
          </div>
          <div className="space-y-3 pt-2">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
      </Card>
    </div>
  );
}

/** Full inset admin shell + content skeleton while protected admin layout and auth resolve. */
export function AdminShellSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat dashboard admin"
      className="flex min-h-svh w-full bg-sidebar"
    >
      <aside
        aria-hidden="true"
        className="hidden w-64 shrink-0 flex-col justify-between p-3 md:flex"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <Skeleton className="size-8 rounded-lg" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <div className="space-y-1.5 pt-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-2.5 px-2.5 py-2">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-3.5 w-28" />
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2.5 px-2 py-2">
          <Skeleton className="size-8 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col p-2">
        <div className="flex min-h-full flex-1 flex-col rounded-2xl border border-border/60 bg-background">
          <div className="flex h-14 items-center justify-between border-b border-border/60 px-4 md:px-6">
            <div className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-lg" />
              <Skeleton className="h-4 w-44" />
            </div>
            <Skeleton className="size-8 rounded-lg" />
          </div>
          <div className="flex-1 px-4 pb-8 md:px-6">
            <AdminGenericSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}
