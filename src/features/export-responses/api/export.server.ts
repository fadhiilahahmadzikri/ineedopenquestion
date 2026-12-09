import 'server-only';
import { listAnswersForSessionIds } from '@/entities/answer/server';
import type { SessionStatus } from '@/entities/session';
import {
  hydrateExportSessions,
  listExportableSessionsPage,
  type ExportSessionsPagePayload,
} from '@/entities/session/server';
import { EXPORT_CONFIG } from '@/shared/config';

export async function buildExportSessionsPage(options: {
  tenantId?: string;
  interviewId?: string;
  sessionId?: string;
  sessionIds?: string[];
  status?: SessionStatus;
  query?: string;
  page?: number;
  pageSize?: number;
  includeHistory?: boolean;
}): Promise<ExportSessionsPagePayload> {
  const pageResult = await listExportableSessionsPage({
    tenantId: options.tenantId,
    interviewId: options.interviewId,
    sessionId: options.sessionId,
    sessionIds: options.sessionIds,
    status: options.status,
    query: options.query,
    page: options.page ?? 1,
    pageSize: options.pageSize ?? EXPORT_CONFIG.DEFAULT_SESSION_PAGE_SIZE,
  });

  const sessionIds = pageResult.items.map((s) => s.sessionId);
  const answersBySession = await listAnswersForSessionIds(
    sessionIds,
    Boolean(options.includeHistory),
  );

  const sessions = hydrateExportSessions(pageResult.items, answersBySession);

  return {
    page: pageResult.page,
    pageSize: pageResult.pageSize,
    totalSessions: pageResult.totalCount,
    totalPages: pageResult.totalPages,
    hasNextPage: pageResult.page < pageResult.totalPages,
    sessions,
  };
}
