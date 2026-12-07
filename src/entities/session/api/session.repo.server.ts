import 'server-only';
import { and, desc, eq, ilike, inArray, lt, or, sql } from 'drizzle-orm';
import { interviewSchema, type InterviewDefinition } from '@/entities/interview/@x/session';
import {
  ADMIN_SESSIONS_DEFAULT_PAGE_SIZE,
  ADMIN_SESSIONS_MAX_PAGE_SIZE,
} from '@/shared/config';
import {
  answers,
  getDb,
  interviews,
  interviewSessions,
  interviewVersions,
  sessionEvents,
} from '@/shared/lib/db';
import type { SessionStatus } from '../model/types';

export interface SessionWithVersion {
  id: string;
  interviewId: string;
  interviewSlug: string;
  interviewVersionId: string;
  status: SessionStatus;
  tokenHash: string;
  locale: string;
  consentTextVersion: string;
  consentedAt: Date;
  startedAt: Date;
  lastSeenAt: Date;
  completedAt: Date | null;
  metadata: Record<string, unknown>;
  definition: InterviewDefinition;
}

export interface AdminSessionListItem {
  id: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  version: number;
  status: SessionStatus;
  locale: string;
  respondentName: string | null;
  firstAnswerPreview: string | null;
  startedAt: Date;
  lastSeenAt: Date;
  completedAt: Date | null;
  activeAnswerCount: number;
}

export interface AdminSessionListResult {
  items: AdminSessionListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function createSessionRecord(input: {
  interviewVersionId: string;
  tokenHash: string;
  locale: string;
  consentTextVersion: string;
  userAgent: string | null;
  capability: Record<string, unknown>;
  metadata: Record<string, unknown>;
}): Promise<{ id: string }> {
  const db = getDb();
  const [created] = await db
    .insert(interviewSessions)
    .values({
      interviewVersionId: input.interviewVersionId,
      status: 'in_progress',
      tokenHash: input.tokenHash,
      locale: input.locale,
      consentTextVersion: input.consentTextVersion,
      consentedAt: new Date(),
      userAgent: input.userAgent,
      capability: input.capability,
      metadata: input.metadata,
    })
    .returning({ id: interviewSessions.id });

  if (!created) {
    throw new Error('Failed to create interview session.');
  }
  return created;
}

export async function findSessionWithVersionById(
  sessionId: string,
): Promise<SessionWithVersion | null> {
  const db = getDb();
  const rows = await db
    .select({
      id: interviewSessions.id,
      interviewId: interviews.id,
      interviewSlug: interviews.slug,
      interviewVersionId: interviewSessions.interviewVersionId,
      status: interviewSessions.status,
      tokenHash: interviewSessions.tokenHash,
      locale: interviewSessions.locale,
      consentTextVersion: interviewSessions.consentTextVersion,
      consentedAt: interviewSessions.consentedAt,
      startedAt: interviewSessions.startedAt,
      lastSeenAt: interviewSessions.lastSeenAt,
      completedAt: interviewSessions.completedAt,
      metadata: interviewSessions.metadata,
      definition: interviewVersions.definition,
    })
    .from(interviewSessions)
    .innerJoin(interviewVersions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .innerJoin(interviews, eq(interviewVersions.interviewId, interviews.id))
    .where(eq(interviewSessions.id, sessionId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    ...row,
    definition: interviewSchema.parse(row.definition),
  };
}

export async function markSessionCompleted(sessionId: string): Promise<void> {
  const db = getDb();
  const now = new Date();
  await db
    .update(interviewSessions)
    .set({
      status: 'completed',
      completedAt: now,
      lastSeenAt: now,
    })
    .where(eq(interviewSessions.id, sessionId));
}

export async function appendSessionEvents(
  sessionId: string,
  events: Array<{ type: string; payload: Record<string, unknown>; occurredAt?: Date }>,
): Promise<void> {
  if (events.length === 0) return;
  const db = getDb();
  await db.insert(sessionEvents).values(
    events.map((ev) => ({
      sessionId,
      type: ev.type,
      payload: ev.payload,
      occurredAt: ev.occurredAt ?? new Date(),
    })),
  );
}

export async function listSessionsForAdmin(filters: {
  interviewId?: string;
  status?: SessionStatus;
  query?: string;
  page?: number;
  pageSize?: number | 'all';
}): Promise<AdminSessionListResult> {
  const db = getDb();
  const conditions = [];
  if (filters.interviewId) {
    conditions.push(eq(interviews.id, filters.interviewId));
  }
  if (filters.status) {
    conditions.push(eq(interviewSessions.status, filters.status));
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

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(interviewSessions)
    .innerJoin(interviewVersions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .innerJoin(interviews, eq(interviewVersions.interviewId, interviews.id))
    .where(whereClause);

  const totalCount = countRow?.total ?? 0;
  const effectivePageSize =
    filters.pageSize === 'all'
      ? Math.max(1, totalCount)
      : Math.min(
          ADMIN_SESSIONS_MAX_PAGE_SIZE,
          Math.max(1, filters.pageSize ?? ADMIN_SESSIONS_DEFAULT_PAGE_SIZE),
        );
  const totalPages =
    filters.pageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / effectivePageSize));
  const safePage =
    filters.pageSize === 'all' ? 1 : Math.min(totalPages, Math.max(1, filters.page ?? 1));
  const offset = (safePage - 1) * effectivePageSize;

  const baseQuery = db
    .select({
      id: interviewSessions.id,
      interviewId: interviews.id,
      interviewTitle: interviews.title,
      interviewSlug: interviews.slug,
      version: interviewVersions.version,
      status: interviewSessions.status,
      locale: interviewSessions.locale,
      respondentName: sql<string | null>`nullif(trim(coalesce(${interviewSessions.metadata}->>'respondentName', '')), '')`,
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
    })
    .from(interviewSessions)
    .innerJoin(interviewVersions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .innerJoin(interviews, eq(interviewVersions.interviewId, interviews.id))
    .leftJoin(answers, eq(answers.sessionId, interviewSessions.id))
    .where(whereClause)
    .groupBy(interviewSessions.id, interviews.id, interviewVersions.version)
    .orderBy(desc(interviewSessions.startedAt));

  const items =
    filters.pageSize === 'all'
      ? await baseQuery
      : await baseQuery.limit(effectivePageSize).offset(offset);

  return {
    items,
    totalCount,
    page: safePage,
    pageSize: effectivePageSize,
    totalPages,
  };
}

export async function deleteSessionRow(sessionId: string): Promise<void> {
  const db = getDb();
  await db.delete(interviewSessions).where(eq(interviewSessions.id, sessionId));
}

export async function findExpiredSessionsForRetention(): Promise<
  Array<{ sessionId: string; audioPaths: string[] }>
> {
  const db = getDb();
  const rows = await db
    .select({
      id: interviewSessions.id,
      startedAt: interviewSessions.startedAt,
      definition: interviewVersions.definition,
    })
    .from(interviewSessions)
    .innerJoin(interviewVersions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .where(lt(interviewSessions.startedAt, new Date(Date.now() - 24 * 60 * 60 * 1000)));

  const nowMs = Date.now();
  const expiredIds: string[] = [];
  for (const row of rows) {
    const def = interviewSchema.safeParse(row.definition);
    const retentionDays = def.success ? def.data.settings.retentionDays : 365;
    const cutoff = nowMs - retentionDays * 24 * 60 * 60 * 1000;
    if (row.startedAt.getTime() < cutoff) {
      expiredIds.push(row.id);
    }
  }

  if (expiredIds.length === 0) return [];

  const audioRows = await db
    .select({
      sessionId: answers.sessionId,
      audioPath: answers.audioPath,
    })
    .from(answers)
    .where(inArray(answers.sessionId, expiredIds));

  const bySession = new Map<string, string[]>();
  for (const id of expiredIds) bySession.set(id, []);
  for (const r of audioRows) {
    if (r.audioPath) {
      bySession.get(r.sessionId)?.push(r.audioPath);
    }
  }

  return expiredIds.map((sessionId) => ({
    sessionId,
    audioPaths: bySession.get(sessionId) ?? [],
  }));
}
