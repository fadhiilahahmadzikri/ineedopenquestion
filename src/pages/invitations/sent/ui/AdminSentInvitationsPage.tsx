import { redirect } from 'next/navigation';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import { listWorkspacesBasic } from '@/entities/workspace/server';
import { requireAdminServer, resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { listSentInvitationsForAdminUseCase } from '@/features/share-interview/server';
import {
  ADMIN_SESSIONS_DEFAULT_PAGE_SIZE,
  INTERVIEW_SHARE_STATUSES,
  PAGE_ROUTES,
  type InterviewShareStatus,
} from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { AdminSentInvitationsView } from './AdminSentInvitationsView';

const VALID_SHARE_STATUSES = new Set<InterviewShareStatus>(INTERVIEW_SHARE_STATUSES);

export async function AdminSentInvitationsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    tenantId?: string;
    interviewId?: string;
    status?: string;
    q?: string;
    page?: string;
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
  const requestedTenantId = rawTenantId || (admin.isMasterAdmin ? 'all' : admin.tenantId);
  const readTenantId = resolveAdminReadTenantScope(admin, requestedTenantId);

  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const status =
    sp.status && VALID_SHARE_STATUSES.has(sp.status as InterviewShareStatus)
      ? (sp.status as InterviewShareStatus)
      : undefined;
  const interviewId = sp.interviewId?.trim() || undefined;
  const query = sp.q?.trim() || undefined;

  const [overview, interviews, workspaces] = await Promise.all([
    listSentInvitationsForAdminUseCase({
      tenantId: readTenantId,
      interviewId,
      status,
      query,
      page,
      pageSize: ADMIN_SESSIONS_DEFAULT_PAGE_SIZE,
    }),
    listInterviewsForAdmin(readTenantId),
    admin.isMasterAdmin ? listWorkspacesBasic() : Promise.resolve(undefined),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Undangan Terkirim</h1>
        <p className="text-sm text-muted-foreground">
          Tinjau dan kelola undangan wawancara privat yang telah Anda distribusikan.
        </p>
      </div>

      <AdminSentInvitationsView
        overview={overview}
        interviews={interviews.map((iv) => ({ id: iv.id, title: iv.title }))}
        tenants={workspaces}
        initialFilters={{
          tenantId: admin.isMasterAdmin ? requestedTenantId : admin.tenantId,
          interviewId,
          status,
          query,
        }}
        showTenantColumn={Boolean(admin.isMasterAdmin && !readTenantId)}
      />
    </div>
  );
}
