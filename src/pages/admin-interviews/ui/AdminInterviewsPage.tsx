import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowLeftIcon,
  Building2Icon,
  ClipboardListIcon,
  PlusIcon,
  SearchXIcon,
  Share2Icon,
} from 'lucide-react';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import { listWorkspacesBasic, listWorkspacesWithStats } from '@/entities/workspace/server';
import { requireAdminServer, resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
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
import { MasterTenantBentoGrid } from '@/widgets/master-tenant-bento-grid';
import { AdminInterviewsFilterBar } from './AdminInterviewsFilterBar';
import { AdminInterviewsList } from './AdminInterviewsList';

const VALID_STATUSES = new Set(['draft', 'published', 'archived'] as const);

export async function AdminInterviewsPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; status?: string; tenantId?: string }>;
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
  const rawTenantId = sp.tenantId?.trim() ?? '';

  if (admin.isMasterAdmin && !rawTenantId) {
    const workspacesWithStats = await listWorkspacesWithStats();
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">Pilih Tenant: Daftar Wawancara</h1>
            <p className="text-sm text-muted-foreground">
              Tinjau ringkasan instrumen wawancara, sesi responden, dan kapasitas media setiap tenant
              sebelum membuka daftar wawancara.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={PAGE_ROUTES.ADMIN_SOCIALS}
              prefetch={false}
              className={buttonVariants({ variant: 'outline' })}
              title="Kelola Link Sosial Media (Linktree)"
            >
              <Share2Icon className="size-4" aria-hidden="true" />
              Sosmed
            </Link>
            <Link
              href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW}
              prefetch={false}
              className={buttonVariants()}
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              Buat Wawancara
            </Link>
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

  const [interviews, workspaces] = await Promise.all([
    listInterviewsForAdmin(readTenantId, {
      query: query || undefined,
      status,
    }),
    admin.isMasterAdmin ? listWorkspacesBasic() : Promise.resolve(undefined),
  ]);

  const isMasterAllTenants = admin.isMasterAdmin && rawTenantId === 'all';
  const lockedTenantId =
    admin.isMasterAdmin && rawTenantId && rawTenantId !== 'all' ? rawTenantId : undefined;
  const selectedTenantName = isMasterAllTenants
    ? 'Semua Tenant'
    : (workspaces?.find((w) => w.id === lockedTenantId)?.name ?? lockedTenantId ?? admin.tenantName);

  const hasFilters = Boolean(query || status);
  const resetHref = lockedTenantId
    ? `${PAGE_ROUTES.ADMIN_HOME}?tenantId=${encodeURIComponent(lockedTenantId)}`
    : isMasterAllTenants
      ? `${PAGE_ROUTES.ADMIN_HOME}?tenantId=all`
      : PAGE_ROUTES.ADMIN_HOME;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {admin.isMasterAdmin ? (
        <AdminBreadcrumbOverride
          items={[
            { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
            { label: selectedTenantName },
          ]}
        />
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Daftar Wawancara</h1>
          <p className="text-sm text-muted-foreground">
            {admin.isMasterAdmin
              ? `Mode Master Admin · ${selectedTenantName} · ${interviews.length} wawancara ditampilkan`
              : `Workspace ${admin.tenantName} · ${interviews.length} wawancara ditampilkan`}
          </p>
        </div>

        {admin.isMasterAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="subtle" className="h-7 gap-1.5 px-2.5 text-xs">
              <Building2Icon className="size-3.5" aria-hidden="true" />
              {selectedTenantName}
            </Badge>
            <Link
              href={PAGE_ROUTES.ADMIN_HOME}
              prefetch={false}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
              Pilih Tenant Lain
            </Link>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminInterviewsFilterBar
          tenants={isMasterAllTenants ? workspaces : undefined}
          lockedTenantId={lockedTenantId}
          preserveAllTenants={isMasterAllTenants}
          initialTenantId={requestedTenantId}
          initialQuery={query}
          initialStatus={status ?? ''}
        />
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={PAGE_ROUTES.ADMIN_SOCIALS}
            prefetch={false}
            className={cn(buttonVariants({ variant: 'outline' }), 'shrink-0')}
            title="Kelola Link Sosial Media (Linktree)"
          >
            <Share2Icon className="size-4" aria-hidden="true" />
            Sosmed
          </Link>
          <Link
            href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW}
            prefetch={false}
            className={cn(buttonVariants(), 'shrink-0')}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            Buat Wawancara
          </Link>
        </div>
      </div>

      {interviews.length === 0 ? (
        <TableCard>
          <div className="rounded-xl bg-card ring-1 ring-border/70 shadow-[var(--shadow-clerk-card)]">
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  {hasFilters ? <SearchXIcon /> : <ClipboardListIcon />}
                </EmptyMedia>
                <EmptyTitle>
                  {hasFilters ? 'Tidak ada wawancara yang cocok' : 'Belum ada wawancara'}
                </EmptyTitle>
                <EmptyDescription>
                  {hasFilters
                    ? 'Coba ubah kata kunci pencarian atau pilih semua status.'
                    : 'Tambahkan proyek wawancara pertama agar link narasumber siap dibagikan.'}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {hasFilters ? (
                  <Link href={resetHref} prefetch={false} className={buttonVariants({ variant: 'outline' })}>
                    Tampilkan Semua
                  </Link>
                ) : (
                  <Link
                    href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW}
                    prefetch={false}
                    className={buttonVariants()}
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
    </div>
  );
}
