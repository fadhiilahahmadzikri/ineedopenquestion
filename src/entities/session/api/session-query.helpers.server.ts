import 'server-only';
import { and, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { interviewSchema, type InterviewDefinition } from '@/entities/interview/@x/session';
import { RESPONDENT_AGE_LIMITS, type SessionStatus } from '@/shared/config';
import { answers, interviews, interviewSessions } from '@/shared/lib/db';

export function respondentAgeSqlExpr() {
  return sql<number | null>`case
    when (${interviewSessions.metadata}->>'respondentAge') ~ '^[0-9]{1,3}$'
      and (${interviewSessions.metadata}->>'respondentAge')::int between ${RESPONDENT_AGE_LIMITS.MIN} and ${RESPONDENT_AGE_LIMITS.MAX}
    then (${interviewSessions.metadata}->>'respondentAge')::int
    else null
  end`;
}

export function buildAdminSessionWhereClause(filters: {
  tenantId?: string;
  interviewId?: string;
  sessionId?: string;
  sessionIds?: string[];
  status?: SessionStatus;
  query?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const conditions = [];
  if (filters.tenantId) {
    conditions.push(eq(interviews.tenantId, filters.tenantId));
  }
  if (filters.interviewId) {
    conditions.push(eq(interviews.id, filters.interviewId));
  }
  if (filters.sessionId) {
    conditions.push(eq(interviewSessions.id, filters.sessionId));
  }
  if (filters.sessionIds && filters.sessionIds.length > 0) {
    conditions.push(inArray(interviewSessions.id, filters.sessionIds));
  }
  if (filters.status) {
    conditions.push(eq(interviewSessions.status, filters.status));
  }
  if (filters.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)) {
    conditions.push(
      gte(interviewSessions.startedAt, new Date(`${filters.dateFrom}T00:00:00.000+07:00`)),
    );
  }
  if (filters.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)) {
    conditions.push(
      lte(interviewSessions.startedAt, new Date(`${filters.dateTo}T23:59:59.999+07:00`)),
    );
  }
  const search = filters.query?.trim();
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        ilike(interviews.title, pattern),
        sql`coalesce(${interviewSessions.metadata}->>'respondentName', '') ilike ${pattern}`,
        sql`exists (
          select 1 from ${answers} a_search
          where a_search.session_id = ${interviewSessions.id}
            and a_search.superseded_at is null
            and coalesce(a_search.transcript, '') ilike ${pattern}
        )`,
      ),
    );
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
}

export function parseDefinitionCached(
  interviewId: string,
  raw: unknown,
  cache: Map<string, InterviewDefinition>,
): InterviewDefinition {
  const cached = cache.get(interviewId);
  if (cached) return cached;
  const parsed = interviewSchema.parse(raw);
  cache.set(interviewId, parsed);
  return parsed;
}
