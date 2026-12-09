import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ClipboardListIcon, PlusIcon, SearchXIcon, Share2Icon } from 'lucide-react';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import { listWorkspacesBasic } from '@/entities/workspace/server';
import { requireAdminServer, resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { PAGE_ROUTES } from '@/shared/config';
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
  const requestedTenantId = sp.tenantId?.trim() ?? '';
  const readTenantId = resolveAdminReadTenantScope(admin, requestedTenantId);

  const [interviews, workspaces] = await Promise.all([
    listInterviewsForAdmin(readTenantId, {
      query: query || undefined,
      status,
    }),
    admin.isMasterAdmin ? listWorkspacesBasic() : Promise.resolve(undefined),
  ]);

  const hasFilters = Boolean(query || status || (admin.isMasterAdmin && requestedTenantId));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Daftar Wawancara</h1>
        <p className="text-sm text-muted-foreground">
          {admin.isMasterAdmin
            ? `Mode Master Admin · ${interviews.length} wawancara ditampilkan`
            : `Workspace ${admin.tenantName} · ${interviews.length} wawancara ditampilkan`}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminInterviewsFilterBar
          tenants={workspaces}
          initialTenantId={requestedTenantId || 'all'}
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
        <div className="rounded-2xl border border-border/60 bg-card">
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
                <Link
                  href={PAGE_ROUTES.ADMIN_HOME}
                  prefetch={false}
                  className={buttonVariants({ variant: 'outline' })}
                >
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
      ) : (
        <AdminInterviewsList
          interviews={interviews}
          showTenantBadge={admin.isMasterAdmin}
        />
      )}
    </div>
  );
}
