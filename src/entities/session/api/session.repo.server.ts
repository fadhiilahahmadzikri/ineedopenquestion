import 'server-only';
import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import { interviewSchema, type InterviewDefinition } from '@/entities/interview/@x/session';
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
  definition: InterviewDefinition;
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
  limit?: number;
}) {
  const db = getDb();
  const conditions = [];
  if (filters.interviewId) {
    conditions.push(eq(interviews.id, filters.interviewId));
  }
  if (filters.status) {
    conditions.push(eq(interviewSessions.status, filters.status));
  }

  const rows = await db
    .select({
      id: interviewSessions.id,
      interviewId: interviews.id,
      interviewTitle: interviews.title,
      interviewSlug: interviews.slug,
      version: interviewVersions.version,
      status: interviewSessions.status,
      locale: interviewSessions.locale,
      startedAt: interviewSessions.startedAt,
      lastSeenAt: interviewSessions.lastSeenAt,
      completedAt: interviewSessions.completedAt,
      activeAnswerCount: sql<number>`count(${answers.id}) filter (where ${answers.supersededAt} is null)::int`,
    })
    .from(interviewSessions)
    .innerJoin(interviewVersions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .innerJoin(interviews, eq(interviewVersions.interviewId, interviews.id))
    .leftJoin(answers, eq(answers.sessionId, interviewSessions.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .groupBy(interviewSessions.id, interviews.id, interviewVersions.version)
    .orderBy(desc(interviewSessions.startedAt))
    .limit(filters.limit ?? 100);

  return rows;
}

export async function listSessionEventsForAdmin(sessionId: string) {
  const db = getDb();
  return db
    .select()
    .from(sessionEvents)
    .where(eq(sessionEvents.sessionId, sessionId))
    .orderBy(sessionEvents.occurredAt);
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
