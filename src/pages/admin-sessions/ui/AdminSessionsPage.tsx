import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeftIcon, Building2Icon } from 'lucide-react';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import type { SessionStatus } from '@/entities/session';
import { listSessionsForAdmin } from '@/entities/session/server';
import { listWorkspacesBasic, listWorkspacesWithStats } from '@/entities/workspace/server';
import { requireAdminServer, resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { ExportResponsesPopover } from '@/features/export-responses';
import { serializeAdminSessionList } from '@/features/export-responses/server';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { Badge } from '@/shared/ui/badge';
import { buttonVariants } from '@/shared/ui/button';
import { AdminSessionsView } from '@/widgets/admin-sessions-table';
import { AdminBreadcrumbOverride } from '@/widgets/admin-shell';
import { MasterTenantBentoGrid } from '@/widgets/master-tenant-bento-grid';

const VALID_STATUSES = new Set<SessionStatus>(['in_progress', 'completed', 'abandoned']);

const DATE_PARAM_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function AdminSessionsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    tenantId?: string;
    page?: string;
    status?: string;
    interviewId?: string;
    q?: string;
    dateFrom?: string;
    dateTo?: string;
  }>;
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
  const rawTenantId = sp.tenantId?.trim() ?? '';

  if (admin.isMasterAdmin && !rawTenantId) {
    const workspacesWithStats = await listWorkspacesWithStats();
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Pilih Tenant: Jawaban Masuk</h1>
          <p className="text-sm text-muted-foreground">
            Tinjau jumlah sesi masuk, tingkat penyelesaian, dan volume media setiap tenant sebelum
            membuka tabel jawaban responden.
          </p>
        </div>

        <MasterTenantBentoGrid
          tenants={workspacesWithStats}
          mode="sessions"
          baseHref={PAGE_ROUTES.ADMIN_SESSIONS}
        />
      </div>
    );
  }

  const requestedTenantId = rawTenantId || 'all';
  const readTenantId = resolveAdminReadTenantScope(admin, requestedTenantId);
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const status = sp.status && VALID_STATUSES.has(sp.status as SessionStatus)
    ? (sp.status as SessionStatus)
    : undefined;
  const interviewId = sp.interviewId?.trim() || undefined;
  const query = sp.q?.trim() || undefined;
  const dateFrom = sp.dateFrom && DATE_PARAM_RE.test(sp.dateFrom) ? sp.dateFrom : undefined;
  const dateTo = sp.dateTo && DATE_PARAM_RE.test(sp.dateTo) ? sp.dateTo : undefined;

  const [sessionsResult, interviews, workspaces] = await Promise.all([
    listSessionsForAdmin({
      tenantId: readTenantId,
      interviewId,
      status,
      query,
      dateFrom,
      dateTo,
      page,
    }),
    listInterviewsForAdmin(readTenantId),
    admin.isMasterAdmin ? listWorkspacesBasic() : Promise.resolve(undefined),
  ]);

  const initialData = serializeAdminSessionList(sessionsResult);
  const isMasterAllTenants = admin.isMasterAdmin && rawTenantId === 'all';
  const lockedTenantId =
    admin.isMasterAdmin && rawTenantId && rawTenantId !== 'all' ? rawTenantId : undefined;
  const selectedTenantName = isMasterAllTenants
    ? 'Semua Tenant'
    : (workspaces?.find((w) => w.id === lockedTenantId)?.name ?? lockedTenantId ?? admin.tenantName);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {admin.isMasterAdmin ? (
        <AdminBreadcrumbOverride
          items={[
            { label: 'Jawaban Masuk', href: PAGE_ROUTES.ADMIN_SESSIONS },
            { label: selectedTenantName },
          ]}
        />
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Jawaban Masuk</h1>
          <p className="text-sm text-muted-foreground">
            {admin.isMasterAdmin
              ? `Mode Master Admin · ${selectedTenantName} · Dengarkan rekaman suara, baca transkrip, atau unduh jawaban.`
              : 'Dengarkan rekaman suara, baca transkrip, atau unduh semua jawaban responden.'}
          </p>
        </div>

        {admin.isMasterAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="subtle" className="h-7 gap-1.5 px-2.5 text-xs">
              <Building2Icon className="size-3.5" aria-hidden="true" />
              {selectedTenantName}
            </Badge>
            <Link
              href={PAGE_ROUTES.ADMIN_SESSIONS}
              prefetch={false}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
              Pilih Tenant Lain
            </Link>
          </div>
        ) : null}
      </div>

      <AdminSessionsView
        initialData={initialData}
        initialParams={{
          tenantId: admin.isMasterAdmin ? requestedTenantId : admin.tenantId,
          interviewId,
          status,
          query,
          dateFrom,
          dateTo,
          page,
        }}
        basePath={PAGE_ROUTES.ADMIN_SESSIONS}
        tenants={isMasterAllTenants ? workspaces : undefined}
        lockedTenantId={lockedTenantId}
        showTenantColumn={isMasterAllTenants}
        interviews={interviews.map((iv) => ({ id: iv.id, title: iv.title }))}
        headerActions={
          <ExportResponsesPopover
            tenantId={admin.isMasterAdmin ? requestedTenantId : admin.tenantId}
            interviewId={interviewId}
          />
        }
      />
    </div>
  );
}
