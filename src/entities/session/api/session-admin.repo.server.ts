import 'server-only';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { ActiveAnswer, InterviewDefinition } from '@/entities/interview/@x/session';
import {
  ADMIN_SESSIONS_DEFAULT_PAGE_SIZE,
  ADMIN_SESSIONS_MAX_PAGE_SIZE,
  COMPLETED_SESSION_POSITION,
  type SessionQuestionStage,
  type SessionStatus,
} from '@/shared/config';
import { computeSessionPresenceKey } from '@/shared/lib/crypto';
import { answers, getDb, interviews, interviewSessions, workspaces } from '@/shared/lib/db';
import { resolveSessionQuestionPosition } from '../lib/session-progress';
import {
  buildAdminSessionWhereClause,
  parseDefinitionCached,
  respondentAgeSqlExpr,
} from './session-query.helpers.server';
import { listInProgressSessionPresenceMap } from './session.repo.server';

export interface AdminSessionListItem {
  id: string;
  presenceKey: string;
  tenantId: string;
  tenantName: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  status: SessionStatus;
  locale: string;
  respondentName: string | null;
  respondentAge?: number | null;
  firstAnswerPreview: string | null;
  startedAt: Date;
  lastSeenAt: Date;
  completedAt: Date | null;
  activeAnswerCount: number;
  currentQuestionStage: SessionQuestionStage;
  currentQuestionNumber: number | null;
  currentQuestionId: string | null;
  currentQuestionPrompt: string | null;
}

export interface AdminSessionListResult {
  items: AdminSessionListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function normalizeRequestedPageSize(pageSize: number | 'all' | undefined): number {
  if (pageSize === 'all') return 1;
  return Math.min(
    ADMIN_SESSIONS_MAX_PAGE_SIZE,
    Math.max(1, pageSize ?? ADMIN_SESSIONS_DEFAULT_PAGE_SIZE),
  );
}

export async function listSessionsForAdmin(filters: {
  tenantId?: string;
  interviewId?: string;
  status?: SessionStatus;
  presenceKeys?: string[];
  query?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number | 'all';
}): Promise<AdminSessionListResult> {
  const db = getDb();
  const requestedPageSize = normalizeRequestedPageSize(filters.pageSize);

  let scopedSessionIds: string[] | undefined;
  if (filters.presenceKeys !== undefined) {
    if (filters.presenceKeys.length === 0) {
      return { items: [], totalCount: 0, page: 1, pageSize: requestedPageSize, totalPages: 1 };
    }
    const presenceMap = await listInProgressSessionPresenceMap(filters.tenantId, filters.interviewId);
    const requestedKeys = new Set(filters.presenceKeys);
    const matchedIds: string[] = [];
    for (const [sessionId, presenceKey] of presenceMap.entries()) {
      if (requestedKeys.has(presenceKey)) {
        matchedIds.push(sessionId);
      }
    }
    if (matchedIds.length === 0) {
      return { items: [], totalCount: 0, page: 1, pageSize: requestedPageSize, totalPages: 1 };
    }
    scopedSessionIds = matchedIds;
  }

  const whereClause = buildAdminSessionWhereClause({
    ...filters,
    sessionIds: scopedSessionIds,
  });

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(whereClause);

  const totalCount = countRow?.total ?? 0;
  const effectivePageSize =
    filters.pageSize === 'all' ? Math.max(1, totalCount) : requestedPageSize;
  const totalPages =
    filters.pageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / effectivePageSize));
  const safePage =
    filters.pageSize === 'all' ? 1 : Math.min(totalPages, Math.max(1, filters.page ?? 1));
  const offset = (safePage - 1) * effectivePageSize;

  const baseQuery = db
    .select({
      id: interviewSessions.id,
      tenantId: interviews.tenantId,
      tenantName: workspaces.name,
      interviewId: interviews.id,
      interviewTitle: interviews.title,
      interviewSlug: interviews.slug,
      status: interviewSessions.status,
      locale: interviewSessions.locale,
      respondentName: sql<string | null>`nullif(trim(coalesce(${interviewSessions.metadata}->>'respondentName', '')), '')`,
      respondentAge: respondentAgeSqlExpr(),
      firstAnswerPreview: sql<string | null>`(
        select nullif(trim(a_first.transcript), '')
        from ${answers} a_first
        where a_first.session_id = ${interviewSessions.id}
          and a_first.superseded_at is null
          and a_first.transcript is not null
          and length(trim(a_first.transcript)) > 0
        order by a_first.created_at asc
        limit 1
      )`,
      startedAt: interviewSessions.startedAt,
      lastSeenAt: interviewSessions.lastSeenAt,
      completedAt: interviewSessions.completedAt,
      activeAnswerCount: sql<number>`count(${answers.id}) filter (where ${answers.supersededAt} is null)::int`,
      definition: interviews.definition,
    })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
    .leftJoin(answers, eq(answers.sessionId, interviewSessions.id))
    .where(whereClause)
    .groupBy(interviewSessions.id, interviews.id, workspaces.id)
    .orderBy(desc(interviewSessions.startedAt));

  const items =
    filters.pageSize === 'all'
      ? await baseQuery
      : await baseQuery.limit(effectivePageSize).offset(offset);

  const nonCompletedIds = items
    .filter((item) => item.status !== 'completed')
    .map((item) => item.id);

  const answersBySessionId = new Map<string, ActiveAnswer[]>();
  if (nonCompletedIds.length > 0) {
    const activeAnswerRows = await db
      .select({
        sessionId: answers.sessionId,
        questionId: answers.questionId,
        polarity: answers.polarity,
      })
      .from(answers)
      .where(and(inArray(answers.sessionId, nonCompletedIds), isNull(answers.supersededAt)))
      .orderBy(asc(answers.createdAt));

    for (const row of activeAnswerRows) {
      const list = answersBySessionId.get(row.sessionId) ?? [];
      list.push({ questionId: row.questionId, polarity: row.polarity });
      answersBySessionId.set(row.sessionId, list);
    }
  }

  const definitionCache = new Map<string, InterviewDefinition>();

  return {
    items: items.map(({ definition: rawDefinition, ...item }) => {
      const position =
        item.status === 'completed'
          ? COMPLETED_SESSION_POSITION
          : resolveSessionQuestionPosition({
              status: item.status,
              definition: parseDefinitionCached(item.interviewId, rawDefinition, definitionCache),
              activeAnswers: answersBySessionId.get(item.id) ?? [],
            });

      return {
        ...item,
        presenceKey: computeSessionPresenceKey(item.id),
        ...position,
      };
    }),
    totalCount,
    page: safePage,
    pageSize: effectivePageSize,
    totalPages,
  };
}
