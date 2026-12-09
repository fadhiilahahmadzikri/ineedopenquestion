import { redirect } from 'next/navigation';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import type { SessionStatus } from '@/entities/session';
import { listSessionsForAdmin } from '@/entities/session/server';
import { listWorkspacesBasic } from '@/entities/workspace/server';
import { requireAdminServer, resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { ExportResponsesPopover } from '@/features/export-responses';
import { serializeAdminSessionList } from '@/features/export-responses/server';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { AdminSessionsView } from '@/widgets/admin-sessions-table';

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
  const requestedTenantId = sp.tenantId?.trim() || 'all';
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

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Jawaban Masuk</h1>
        <p className="text-sm text-muted-foreground">
          Dengarkan rekaman suara, baca transkrip, atau unduh semua jawaban responden.
        </p>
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
        tenants={workspaces}
        showTenantColumn={admin.isMasterAdmin}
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
