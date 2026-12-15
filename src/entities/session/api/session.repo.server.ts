import 'server-only';
import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import { interviewSchema, type InterviewDefinition } from '@/entities/interview/@x/session';
import { ADMIN_SESSIONS_MAX_PAGE_SIZE, type InterviewVisibility } from '@/shared/config';
import { computeSessionPresenceKey } from '@/shared/lib/crypto';
import {
  answers,
  getDb,
  interviews,
  interviewSessions,
  sessionEvents,
  workspaces,
} from '@/shared/lib/db';
import type { StorageProviderId } from '@/shared/api';
import type { SessionStatus } from '../model/types';
import {
  buildAdminSessionWhereClause,
  parseDefinitionCached,
  respondentAgeSqlExpr,
} from './session-query.helpers.server';

export interface SessionWithInterview {
  id: string;
  presenceKey: string;
  tenantId: string;
  tenantName?: string;
  interviewId: string;
  interviewSlug: string;
  interviewVisibility: InterviewVisibility;
  respondentClerkUserId: string | null;
  interviewShareId: string | null;
  status: SessionStatus;
  tokenHash: string;
  locale: string;
  consentTextVersion: string;
  consentedAt: Date;
  startedAt: Date;
  lastSeenAt: Date;
  completedAt: Date | null;
  blockedAt: Date | null;
  selfiePath: string | null;
  selfieStorageProvider: StorageProviderId | null;
  selfieMime: string | null;
  selfieSizeBytes: number | null;
  selfieWidth: number | null;
  selfieHeight: number | null;
  selfieCapturedAt: Date | null;
  metadata: Record<string, unknown>;
  definition: InterviewDefinition;
}

export async function createSessionRecord(input: {
  interviewId: string;
  tokenHash: string;
  locale: string;
  consentTextVersion: string;
  userAgent: string | null;
  capability: Record<string, unknown>;
  metadata: Record<string, unknown>;
  respondentClerkUserId?: string | null;
  interviewShareId?: string | null;
}): Promise<{ id: string }> {
  const db = getDb();
  const [created] = await db
    .insert(interviewSessions)
    .values({
      interviewId: input.interviewId,
      status: 'in_progress',
      tokenHash: input.tokenHash,
      locale: input.locale,
      consentTextVersion: input.consentTextVersion,
      consentedAt: new Date(),
      userAgent: input.userAgent,
      capability: input.capability,
      metadata: input.metadata,
      respondentClerkUserId: input.respondentClerkUserId ?? null,
      interviewShareId: input.interviewShareId ?? null,
    })
    .returning({ id: interviewSessions.id });

  if (!created) {
    throw new Error('Failed to create interview session.');
  }
  return created;
}

export async function findSessionWithInterviewById(
  sessionId: string,
  tenantId?: string,
): Promise<SessionWithInterview | null> {
  const db = getDb();
  const conds = [eq(interviewSessions.id, sessionId)];
  if (tenantId) conds.push(eq(interviews.tenantId, tenantId));

  const rows = await db
    .select({
      id: interviewSessions.id,
      tenantId: interviews.tenantId,
      tenantName: workspaces.name,
      interviewId: interviews.id,
      interviewSlug: interviews.slug,
      interviewVisibility: interviews.visibility,
      respondentClerkUserId: interviewSessions.respondentClerkUserId,
      interviewShareId: interviewSessions.interviewShareId,
      status: interviewSessions.status,
      tokenHash: interviewSessions.tokenHash,
      locale: interviewSessions.locale,
      consentTextVersion: interviewSessions.consentTextVersion,
      consentedAt: interviewSessions.consentedAt,
      startedAt: interviewSessions.startedAt,
      lastSeenAt: interviewSessions.lastSeenAt,
      completedAt: interviewSessions.completedAt,
      blockedAt: interviewSessions.blockedAt,
      selfiePath: interviewSessions.selfiePath,
      selfieStorageProvider: interviewSessions.selfieStorageProvider,
      selfieMime: interviewSessions.selfieMime,
      selfieSizeBytes: interviewSessions.selfieSizeBytes,
      selfieWidth: interviewSessions.selfieWidth,
      selfieHeight: interviewSessions.selfieHeight,
      selfieCapturedAt: interviewSessions.selfieCapturedAt,
      metadata: interviewSessions.metadata,
      definition: interviews.definition,
    })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
    .where(and(...conds))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    ...row,
    presenceKey: computeSessionPresenceKey(row.id),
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

export interface ExportableSessionRow {
  sessionId: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  respondentName: string | null;
  respondentAge?: number | null;
  status: SessionStatus;
  startedAt: Date;
  completedAt: Date | null;
  selfiePath: string | null;
  selfieMime: string | null;
  selfieCapturedAt: Date | null;
  definition: InterviewDefinition;
}

export interface ExportableSessionPageResult {
  items: ExportableSessionRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Returns `sessionId -> opaque presenceKey` for currently unfinished sessions (`in_progress`)
 * so server purge checks and live avatar lookups can match against live WebSocket presence keys.
 */
export async function listInProgressSessionPresenceMap(
  tenantId?: string,
  interviewId?: string,
): Promise<Map<string, string>> {
  const db = getDb();
  const conditions = [eq(interviewSessions.status, 'in_progress')];
  if (tenantId) {
    conditions.push(eq(interviews.tenantId, tenantId));
  }
  if (interviewId) {
    conditions.push(eq(interviewSessions.interviewId, interviewId));
  }
  const rows =
    tenantId || interviewId
      ? await db
          .select({ id: interviewSessions.id })
          .from(interviewSessions)
          .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
          .where(and(...conditions))
      : await db
          .select({ id: interviewSessions.id })
          .from(interviewSessions)
          .where(and(...conditions));

  return new Map(rows.map((r) => [r.id, computeSessionPresenceKey(r.id)]));
}

export async function listInProgressTenantIds(): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .selectDistinct({ tenantId: interviews.tenantId })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(eq(interviewSessions.status, 'in_progress'));

  return rows.map((r) => r.tenantId);
}

export async function listExportableSessionsPage(filters: {
  tenantId?: string;
  interviewId?: string;
  sessionId?: string;
  sessionIds?: string[];
  status?: SessionStatus;
  query?: string;
  page?: number;
  pageSize?: number;
}): Promise<ExportableSessionPageResult> {
  const db = getDb();
  const whereClause = buildAdminSessionWhereClause(filters);

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(whereClause);

  const totalCount = countRow?.total ?? 0;
  const effectivePageSize = Math.min(
    ADMIN_SESSIONS_MAX_PAGE_SIZE,
    Math.max(1, filters.pageSize ?? 50),
  );
  const totalPages = Math.max(1, Math.ceil(totalCount / effectivePageSize));
  const safePage = Math.min(totalPages, Math.max(1, filters.page ?? 1));
  const offset = (safePage - 1) * effectivePageSize;

  const rows = await db
    .select({
      sessionId: interviewSessions.id,
      interviewId: interviews.id,
      interviewTitle: interviews.title,
      interviewSlug: interviews.slug,
      respondentName: sql<string | null>`nullif(trim(coalesce(${interviewSessions.metadata}->>'respondentName', '')), '')`,
      respondentAge: respondentAgeSqlExpr(),
      status: interviewSessions.status,
      startedAt: interviewSessions.startedAt,
      completedAt: interviewSessions.completedAt,
      selfiePath: interviewSessions.selfiePath,
      selfieMime: interviewSessions.selfieMime,
      selfieCapturedAt: interviewSessions.selfieCapturedAt,
      definition: interviews.definition,
    })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(whereClause)
    .orderBy(desc(interviewSessions.startedAt))
    .limit(effectivePageSize)
    .offset(offset);

  const definitionCache = new Map<string, InterviewDefinition>();
  return {
    items: rows.map((r) => ({
      ...r,
      definition: parseDefinitionCached(r.interviewId, r.definition, definitionCache),
    })),
    totalCount,
    page: safePage,
    pageSize: effectivePageSize,
    totalPages,
  };
}

export async function listExportableSessionsByIds(
  sessionIds: string[],
  tenantId?: string,
): Promise<ExportableSessionRow[]> {
  if (sessionIds.length === 0) return [];
  const db = getDb();
  const conds = [inArray(interviewSessions.id, sessionIds)];
  if (tenantId) conds.push(eq(interviews.tenantId, tenantId));

  const rows = await db
    .select({
      sessionId: interviewSessions.id,
      interviewId: interviews.id,
      interviewTitle: interviews.title,
      interviewSlug: interviews.slug,
      respondentName: sql<string | null>`nullif(trim(coalesce(${interviewSessions.metadata}->>'respondentName', '')), '')`,
      respondentAge: respondentAgeSqlExpr(),
      status: interviewSessions.status,
      startedAt: interviewSessions.startedAt,
      completedAt: interviewSessions.completedAt,
      selfiePath: interviewSessions.selfiePath,
      selfieMime: interviewSessions.selfieMime,
      selfieCapturedAt: interviewSessions.selfieCapturedAt,
      definition: interviews.definition,
    })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(and(...conds))
    .orderBy(desc(interviewSessions.startedAt));

  const definitionCache = new Map<string, InterviewDefinition>();
  return rows.map((r) => ({
    ...r,
    definition: parseDefinitionCached(r.interviewId, r.definition, definitionCache),
  }));
}

export async function listAuthorizedSessionIds(
  sessionIds: string[],
  tenantId?: string,
): Promise<string[]> {
  if (sessionIds.length === 0) return [];
  const db = getDb();
  const conds = [inArray(interviewSessions.id, sessionIds)];
  if (tenantId) {
    conds.push(eq(interviews.tenantId, tenantId));
  }
  const rows = tenantId
    ? await db
        .select({ id: interviewSessions.id })
        .from(interviewSessions)
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .where(and(...conds))
    : await db
        .select({ id: interviewSessions.id })
        .from(interviewSessions)
        .where(and(...conds));
  return rows.map((r) => r.id);
}

export async function deleteSessionRows(
  sessionIds: string[],
  tenantId?: string,
): Promise<string[]> {
  if (sessionIds.length === 0) return [];
  const db = getDb();
  const conds = [inArray(interviewSessions.id, sessionIds)];
  if (tenantId) {
    conds.push(
      inArray(
        interviewSessions.interviewId,
        db.select({ id: interviews.id }).from(interviews).where(eq(interviews.tenantId, tenantId)),
      ),
    );
  }
  const deleted = await db
    .delete(interviewSessions)
    .where(and(...conds))
    .returning({ id: interviewSessions.id });
  return deleted.map((row) => row.id);
}

export async function deleteSessionRow(sessionId: string, tenantId?: string): Promise<boolean> {
  const deletedIds = await deleteSessionRows([sessionId], tenantId);
  return deletedIds.length > 0;
}

export async function findExpiredSessionsForRetention(): Promise<
  Array<{
    sessionId: string;
    audioObjects: Array<{ provider: StorageProviderId; key: string }>;
    selfieObject: { provider: StorageProviderId; key: string } | null;
  }>
> {
  const db = getDb();
  const rows = await db
    .select({
      id: interviewSessions.id,
      startedAt: interviewSessions.startedAt,
      selfiePath: interviewSessions.selfiePath,
      selfieStorageProvider: interviewSessions.selfieStorageProvider,
      definition: interviews.definition,
    })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(lt(interviewSessions.startedAt, new Date(Date.now() - 24 * 60 * 60 * 1000)));

  const nowMs = Date.now();
  const expiredRows: typeof rows = [];
  for (const row of rows) {
    const def = interviewSchema.safeParse(row.definition);
    const retentionDays = def.success ? def.data.settings.retentionDays : 365;
    const cutoff = nowMs - retentionDays * 24 * 60 * 60 * 1000;
    if (row.startedAt.getTime() < cutoff) {
      expiredRows.push(row);
    }
  }

  if (expiredRows.length === 0) return [];
  const expiredIds = expiredRows.map((r) => r.id);

  const audioRows = await db
    .select({
      sessionId: answers.sessionId,
      audioPath: answers.audioPath,
      audioStorageProvider: answers.audioStorageProvider,
    })
    .from(answers)
    .where(inArray(answers.sessionId, expiredIds));

  const bySession = new Map<string, Array<{ provider: StorageProviderId; key: string }>>();
  for (const id of expiredIds) bySession.set(id, []);
  for (const r of audioRows) {
    if (r.audioPath && r.audioStorageProvider) {
      bySession.get(r.sessionId)?.push({ provider: r.audioStorageProvider, key: r.audioPath });
    }
  }

  return expiredRows.map((row) => ({
    sessionId: row.id,
    audioObjects: bySession.get(row.id) ?? [],
    selfieObject:
      row.selfiePath && row.selfieStorageProvider
        ? { provider: row.selfieStorageProvider, key: row.selfiePath }
        : null,
  }));
}
