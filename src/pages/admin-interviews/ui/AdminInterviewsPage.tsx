import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeftIcon, PlusIcon } from 'lucide-react';
import {
  countArchivedInterviewsForAdmin,
  listArchivedPreviewInterviewsForAdmin,
  listInterviewsForAdmin,
} from '@/entities/interview/server';
import { listWorkspacesBasic, listWorkspacesWithStats } from '@/entities/workspace/server';
import { requireAdminServer, resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { INTERVIEW_VISIBILITIES, PAGE_ROUTES, type InterviewVisibility } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { cn } from '@/shared/lib/utils';
import { buttonVariants } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { TableCard } from '@/shared/ui/table';
import { AdminBreadcrumbOverride } from '@/widgets/admin-shell';
import { MasterScopedHeader, MasterTenantBentoGrid } from '@/widgets/master-tenant-bento-grid';
import { AdminInterviewsActionsMenu } from './AdminInterviewsActionsMenu';
import { AdminInterviewsFilterBar } from './AdminInterviewsFilterBar';
import { AdminInterviewsList } from './AdminInterviewsList';
import { ArchivedInterviewsFolder } from './ArchivedInterviewsFolder';

const VALID_STATUSES = new Set(['draft', 'published', 'archived'] as const);
const VALID_VISIBILITIES = new Set<InterviewVisibility>(INTERVIEW_VISIBILITIES);

function buildInterviewsHref(
  tenantParam?: string,
  options?: { status?: 'archived' },
): string {
  const params = new URLSearchParams();
  if (tenantParam) params.set('tenantId', tenantParam);
  if (options?.status) params.set('status', options.status);
  const qs = params.toString();
  return qs ? `${PAGE_ROUTES.ADMIN_HOME}?${qs}` : PAGE_ROUTES.ADMIN_HOME;
}

export async function AdminInterviewsPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; status?: string; visibility?: string; tenantId?: string }>;
}) {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }
  const admin = authRes.value;

  const sp = (await searchParams) ?? {};
  const query = sp.q?.trim() ?? '';
  const status =
    sp.status && VALID_STATUSES.has(sp.status as 'draft' | 'published' | 'archived')
      ? (sp.status as 'draft' | 'published' | 'archived')
      : undefined;
  const visibility =
    sp.visibility && VALID_VISIBILITIES.has(sp.visibility as InterviewVisibility)
      ? (sp.visibility as InterviewVisibility)
      : undefined;
  const rawTenantId = sp.tenantId?.trim() ?? '';
  const showingArchived = status === 'archived';

  if (admin.isMasterAdmin && !rawTenantId && !showingArchived) {
    const [workspacesWithStats, archivedCount] = await Promise.all([
      listWorkspacesWithStats(),
      countArchivedInterviewsForAdmin(undefined),
    ]);
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">Pilih Tenant: Daftar Wawancara</h1>
            <p className="text-sm text-muted-foreground">
              Pilih organisasi untuk melihat daftar wawancara.
            </p>
          </div>
          <div className="flex shrink-0 items-center">
            <AdminInterviewsActionsMenu
              archivedCount={archivedCount}
              archivedHref={buildInterviewsHref('all', { status: 'archived' })}
            />
          </div>
        </div>

        <MasterTenantBentoGrid
          tenants={workspacesWithStats}
          mode="interviews"
          baseHref={PAGE_ROUTES.ADMIN_HOME}
        />
      </div>
    );
  }

  const requestedTenantId = rawTenantId || 'all';
  const readTenantId = resolveAdminReadTenantScope(admin, requestedTenantId);

  const [interviews, archivedCount, archivedPreviews, workspaces] = await Promise.all([
    listInterviewsForAdmin(readTenantId, {
      query: query || undefined,
      status: showingArchived ? 'archived' : status,
      excludeArchived: !showingArchived && !status,
      visibility,
    }),
    countArchivedInterviewsForAdmin(readTenantId),
    showingArchived
      ? Promise.resolve([])
      : listArchivedPreviewInterviewsForAdmin(readTenantId, 4),
    admin.isMasterAdmin ? listWorkspacesBasic() : Promise.resolve(undefined),
  ]);

  const isMasterAllTenants = admin.isMasterAdmin && (rawTenantId === 'all' || (!rawTenantId && showingArchived));
  const lockedTenantId =
    admin.isMasterAdmin && rawTenantId && rawTenantId !== 'all' ? rawTenantId : undefined;
  const selectedTenantName = isMasterAllTenants
    ? 'Semua Tenant'
    : (workspaces?.find((w) => w.id === lockedTenantId)?.name ?? lockedTenantId ?? admin.tenantName);

  const tenantParam = lockedTenantId ?? (isMasterAllTenants ? 'all' : undefined);
  const activeListHref = buildInterviewsHref(tenantParam);
  const archivedHref = buildInterviewsHref(tenantParam, { status: 'archived' });
  const resetHref = showingArchived ? archivedHref : activeListHref;
  const hasFilters = Boolean(query || visibility);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      {admin.isMasterAdmin ? (
        <AdminBreadcrumbOverride
          items={
            showingArchived
              ? [
                  { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
                  { label: selectedTenantName, href: activeListHref },
                  { label: 'Arsip' },
                ]
              : [
                  { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
                  { label: selectedTenantName },
                ]
          }
        />
      ) : showingArchived ? (
        <AdminBreadcrumbOverride
          items={[
            { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
            { label: 'Arsip Wawancara' },
          ]}
        />
      ) : null}

      {admin.isMasterAdmin ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MasterScopedHeader backHref={PAGE_ROUTES.ADMIN_HOME} title={selectedTenantName} />
          {showingArchived ? (
            <Link
              href={activeListHref}
              prefetch={false}
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'max-md:min-h-11')}
            >
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              Daftar Aktif
            </Link>
          ) : null}
        </div>
      ) : showingArchived ? (
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={activeListHref}
            prefetch={false}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'max-md:min-h-11')}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Daftar Aktif
          </Link>
          <h1 className="text-xl font-semibold tracking-tight">Arsip Wawancara</h1>
        </div>
      ) : (
        <h1 className="text-xl font-semibold tracking-tight">Daftar Wawancara</h1>
      )}

      <div className="flex items-center gap-2">
        <AdminInterviewsFilterBar
          tenants={isMasterAllTenants ? workspaces : undefined}
          lockedTenantId={lockedTenantId}
          preserveAllTenants={isMasterAllTenants}
          showingArchived={showingArchived}
          initialTenantId={requestedTenantId}
          initialQuery={query}
          initialVisibility={visibility ?? ''}
        />
        <AdminInterviewsActionsMenu
          archivedCount={archivedCount}
          archivedHref={archivedHref}
          showingArchived={showingArchived}
          backToActiveHref={activeListHref}
        />
      </div>

      {interviews.length === 0 ? (
        <TableCard>
          <div className="rounded-xl bg-card ring-1 ring-border/70 shadow-[var(--shadow-clerk-card)]">
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="emblem" />
                <EmptyTitle>
                  {hasFilters
                    ? 'Tidak ada wawancara yang cocok'
                    : showingArchived
                      ? 'Belum ada wawancara diarsipkan'
                      : archivedCount > 0
                        ? 'Belum ada wawancara aktif'
                        : 'Belum ada wawancara'}
                </EmptyTitle>
                <EmptyDescription>
                  {hasFilters
                    ? 'Coba ubah kata kunci pencarian atau pilih semua akses.'
                    : showingArchived
                      ? 'Wawancara yang Anda arsipkan akan tersimpan di sini hingga diaktifkan kembali.'
                      : archivedCount > 0
                        ? 'Semua wawancara saat ini berada di folder Arsip Wawancara di bawah.'
                        : 'Tambahkan proyek wawancara pertama agar link narasumber siap dibagikan.'}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {hasFilters ? (
                  <Link
                    href={resetHref}
                    prefetch={false}
                    className={cn(buttonVariants({ variant: 'outline' }), 'max-md:min-h-11')}
                  >
                    Tampilkan Semua
                  </Link>
                ) : showingArchived ? (
                  <Link
                    href={activeListHref}
                    prefetch={false}
                    className={cn(buttonVariants({ variant: 'outline' }), 'max-md:min-h-11')}
                  >
                    Kembali ke Daftar Aktif
                  </Link>
                ) : (
                  <Link
                    href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW}
                    prefetch={false}
                    className={cn(buttonVariants(), 'max-md:min-h-11')}
                  >
                    <PlusIcon className="size-4" aria-hidden="true" />
                    Buat Wawancara Pertama
                  </Link>
                )}
              </EmptyContent>
            </Empty>
          </div>
        </TableCard>
      ) : (
        <AdminInterviewsList
          interviews={interviews}
          showTenantBadge={isMasterAllTenants}
        />
      )}

      {!showingArchived && archivedCount > 0 ? (
        <ArchivedInterviewsFolder
          archivedCount={archivedCount}
          previews={archivedPreviews}
          archivedHref={archivedHref}
        />
      ) : null}
    </div>
  );
}
