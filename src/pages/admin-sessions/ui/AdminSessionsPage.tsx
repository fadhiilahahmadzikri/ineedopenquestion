import { listInterviewsForAdmin } from '@/entities/interview/server';
import type { SessionStatus } from '@/entities/session';
import { listSessionsForAdmin } from '@/entities/session/server';
import { ExportResponsesPopover } from '@/features/export-responses';
import { serializeAdminSessionList } from '@/features/export-responses/server';
import { PAGE_ROUTES } from '@/shared/config';
import { AdminSessionsView } from '@/widgets/admin-sessions-table';

const VALID_STATUSES = new Set<SessionStatus>(['in_progress', 'completed', 'abandoned']);

const DATE_PARAM_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function AdminSessionsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    page?: string;
    status?: string;
    interviewId?: string;
    q?: string;
    dateFrom?: string;
    dateTo?: string;
  }>;
}) {
  const sp = (await searchParams) ?? {};
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const status = sp.status && VALID_STATUSES.has(sp.status as SessionStatus)
    ? (sp.status as SessionStatus)
    : undefined;
  const interviewId = sp.interviewId?.trim() || undefined;
  const query = sp.q?.trim() || undefined;
  const dateFrom = sp.dateFrom && DATE_PARAM_RE.test(sp.dateFrom) ? sp.dateFrom : undefined;
  const dateTo = sp.dateTo && DATE_PARAM_RE.test(sp.dateTo) ? sp.dateTo : undefined;

  const [sessionsResult, interviews] = await Promise.all([
    listSessionsForAdmin({ interviewId, status, query, dateFrom, dateTo, page }),
    listInterviewsForAdmin(),
  ]);

  const initialData = serializeAdminSessionList(sessionsResult);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Jawaban Masuk</h1>
        <p className="text-sm text-muted-foreground">
          Dengarkan rekaman suara, baca transkrip, atau unduh semua jawaban responden.
        </p>
      </div>

      <AdminSessionsView
        initialData={initialData}
        initialParams={{ interviewId, status, query, dateFrom, dateTo, page }}
        basePath={PAGE_ROUTES.ADMIN_SESSIONS}
        interviews={interviews.map((iv) => ({ id: iv.id, title: iv.title }))}
        headerActions={<ExportResponsesPopover interviewId={interviewId} />}
      />
    </div>
  );
}
