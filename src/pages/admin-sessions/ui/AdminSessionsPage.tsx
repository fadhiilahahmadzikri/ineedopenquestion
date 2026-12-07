import { listInterviewsForAdmin } from '@/entities/interview/server';
import type { SessionStatus } from '@/entities/session';
import { listSessionsForAdmin } from '@/entities/session/server';
import { ExportResponsesPopover } from '@/features/export-responses';
import { PAGE_ROUTES } from '@/shared/config';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { AdminSessionsFilterBar, AdminSessionsTable } from '@/widgets/admin-sessions-table';

const VALID_STATUSES = new Set<SessionStatus>(['in_progress', 'completed', 'abandoned']);

export async function AdminSessionsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    page?: string;
    status?: string;
    interviewId?: string;
    q?: string;
  }>;
}) {
  const sp = (await searchParams) ?? {};
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const status = sp.status && VALID_STATUSES.has(sp.status as SessionStatus)
    ? (sp.status as SessionStatus)
    : undefined;
  const interviewId = sp.interviewId?.trim() || undefined;
  const query = sp.q?.trim() || undefined;

  const [sessionsResult, interviews] = await Promise.all([
    listSessionsForAdmin({ interviewId, status, query, page }),
    listInterviewsForAdmin(),
  ]);

  const hasActiveFilters = Boolean(status || interviewId || query);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Jawaban Masuk</h1>
          <p className="text-sm text-muted-foreground">
            Dengarkan rekaman suara, baca transkrip, atau unduh semua jawaban responden.
          </p>
        </div>
        <ExportResponsesPopover interviewId={interviewId} />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-border/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">
              Riwayat Narasumber ({sessionsResult.totalCount})
            </CardTitle>
          </div>
          <AdminSessionsFilterBar
            interviews={interviews.map((iv) => ({ id: iv.id, title: iv.title }))}
            initialQuery={query}
            initialStatus={status}
            initialInterviewId={interviewId}
          />
        </CardHeader>
        <CardContent className="p-0">
          <AdminSessionsTable
            sessions={sessionsResult.items}
            totalCount={sessionsResult.totalCount}
            page={sessionsResult.page}
            pageSize={sessionsResult.pageSize}
            totalPages={sessionsResult.totalPages}
            basePath={PAGE_ROUTES.ADMIN_SESSIONS}
            queryParams={{ status, interviewId, q: query }}
            hasActiveFilters={hasActiveFilters}
          />
        </CardContent>
      </Card>
    </div>
  );
}
