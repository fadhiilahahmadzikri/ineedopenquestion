import 'server-only';
import { and, asc, eq, inArray, isNotNull, isNull, notExists, notInArray, sql } from 'drizzle-orm';
import {
  answerDestinationBackups,
  answers,
  getDb,
  interviews,
  interviewSessions,
  sessionEvents,
  sqlUuidList,
} from '@/shared/lib/db';
import type { AudioStorageStats, UnarchivedAudioCandidate } from '../model/types';

function buildInterviewScopeConditions(interviewScope?: string | string[]) {
  if (typeof interviewScope === 'string') {
    return [eq(interviews.id, interviewScope)];
  }
  if (Array.isArray(interviewScope) && interviewScope.length > 0) {
    return [inArray(interviews.id, interviewScope)];
  }
  return [];
}

export async function getAudioStorageStats(
  interviewScope?: string | string[],
  protectedSessionIds: string[] = [],
): Promise<AudioStorageStats> {
  const db = getDb();
  const baseConds = [isNotNull(answers.audioPath), ...buildInterviewScopeConditions(interviewScope)];
  const archivedPurgeCondition =
    protectedSessionIds.length > 0
      ? sql`${answers.audioArchivedAt} is not null and ${interviewSessions.id} not in (${sqlUuidList(protectedSessionIds)})`
      : sql`${answers.audioArchivedAt} is not null`;

  const [row] = await db
    .select({
      storedFileCount: sql<number>`count(*)::int`,
      storedTotalBytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}), 0)::bigint`,
      unarchivedCompletedCount: sql<number>`count(*) filter (where ${answers.audioArchivedAt} is null and ${interviewSessions.status} = 'completed')::int`,
      unarchivedCompletedBytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}) filter (where ${answers.audioArchivedAt} is null and ${interviewSessions.status} = 'completed'), 0)::bigint`,
      unarchivedAbandonedCount: sql<number>`count(*) filter (where ${answers.audioArchivedAt} is null and ${interviewSessions.status} = 'abandoned')::int`,
      unarchivedAbandonedBytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}) filter (where ${answers.audioArchivedAt} is null and ${interviewSessions.status} = 'abandoned'), 0)::bigint`,
      unarchivedInProgressCount: sql<number>`count(*) filter (where ${answers.audioArchivedAt} is null and ${interviewSessions.status} = 'in_progress')::int`,
      unarchivedInProgressBytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}) filter (where ${answers.audioArchivedAt} is null and ${interviewSessions.status} = 'in_progress'), 0)::bigint`,
      archivedStillInStorageCount: sql<number>`count(*) filter (where ${archivedPurgeCondition})::int`,
      archivedStillInStorageBytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}) filter (where ${archivedPurgeCondition}), 0)::bigint`,
    })
    .from(answers)
    .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(and(...baseConds));

  return {
    storedFileCount: Number(row?.storedFileCount ?? 0),
    storedTotalBytes: Number(row?.storedTotalBytes ?? 0),
    unarchivedCompletedCount: Number(row?.unarchivedCompletedCount ?? 0),
    unarchivedCompletedBytes: Number(row?.unarchivedCompletedBytes ?? 0),
    unarchivedAbandonedCount: Number(row?.unarchivedAbandonedCount ?? 0),
    unarchivedAbandonedBytes: Number(row?.unarchivedAbandonedBytes ?? 0),
    unarchivedInProgressCount: Number(row?.unarchivedInProgressCount ?? 0),
    unarchivedInProgressBytes: Number(row?.unarchivedInProgressBytes ?? 0),
    archivedStillInStorageCount: Number(row?.archivedStillInStorageCount ?? 0),
    archivedStillInStorageBytes: Number(row?.archivedStillInStorageBytes ?? 0),
  };
}

export async function listUnarchivedAudioCandidates(options: {
  interviewId?: string;
  interviewIds?: string[];
  backupTargetDestinationId?: string;
  includeAbandoned: boolean;
  includeInProgress?: boolean;
  includeSuperseded: boolean;
  limit: number;
}): Promise<UnarchivedAudioCandidate[]> {
  const db = getDb();
  const statuses: Array<'completed' | 'abandoned' | 'in_progress'> = ['completed'];
  if (options.includeAbandoned) statuses.push('abandoned');
  if (options.includeInProgress) statuses.push('in_progress');

  const targetDestinationId = options.backupTargetDestinationId;
  const dedupeCondition = targetDestinationId
    ? notExists(
        db
          .select({ one: sql`1` })
          .from(answerDestinationBackups)
          .where(
            and(
              eq(answerDestinationBackups.answerId, answers.id),
              eq(answerDestinationBackups.destinationId, targetDestinationId),
            ),
          ),
      )
    : isNull(answers.audioArchivedAt);

  const conditions = [
    isNotNull(answers.audioPath),
    dedupeCondition,
    inArray(interviewSessions.status, statuses),
    ...buildInterviewScopeConditions(
      options.interviewIds && options.interviewIds.length > 0
        ? options.interviewIds
        : options.interviewId,
    ),
  ];

  if (!options.includeSuperseded) {
    conditions.push(isNull(answers.supersededAt));
  }

  const rows = await db
    .select({
      answerId: answers.id,
      sessionId: interviewSessions.id,
      sessionStatus: interviewSessions.status,
      interviewId: interviews.id,
      interviewSlug: interviews.slug,
      definition: interviews.definition,
      questionId: answers.questionId,
      inputMethod: answers.inputMethod,
      polarity: answers.polarity,
      transcript: answers.transcript,
      transcriptSource: answers.transcriptSource,
      audioPath: answers.audioPath,
      audioMime: answers.audioMime,
      audioDurationMs: answers.audioDurationMs,
      audioSizeBytes: answers.audioSizeBytes,
      supersededAt: answers.supersededAt,
      createdAt: answers.createdAt,
    })
    .from(answers)
    .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(and(...conditions))
    .orderBy(asc(answers.createdAt))
    .limit(options.limit);

  return rows
    .filter((r): r is typeof r & { audioPath: string } => Boolean(r.audioPath))
    .map((r) => ({
      answerId: r.answerId,
      sessionId: r.sessionId,
      sessionStatus: r.sessionStatus,
      interviewId: r.interviewId,
      interviewSlug: r.interviewSlug,
      definition: r.definition,
      questionId: r.questionId,
      inputMethod: r.inputMethod,
      polarity: r.polarity,
      transcript: r.transcript,
      transcriptSource: r.transcriptSource,
      audioPath: r.audioPath,
      audioMime: r.audioMime ?? 'audio/webm',
      audioDurationMs: r.audioDurationMs,
      audioSizeBytes: Number(r.audioSizeBytes ?? 0),
      supersededAt: r.supersededAt ? r.supersededAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
}

/**
 * Computes unbacked-up file count & bytes per destination in 2 compact aggregated SQL queries.
 */
export async function countPendingBackupForDestinations(
  destinations: Array<{ id: string; linkedInterviewIds: string[] }>,
): Promise<Record<string, { files: number; bytes: number }>> {
  const result: Record<string, { files: number; bytes: number }> = {};
  if (destinations.length === 0) return result;

  const db = getDb();
  const destIds = destinations.map((d) => d.id);

  const [totalsRows, receiptRows] = await Promise.all([
    db
      .select({
        interviewId: interviewSessions.interviewId,
        files: sql<number>`count(*)::int`,
        bytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}), 0)::bigint`,
      })
      .from(answers)
      .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
      .where(isNotNull(answers.audioPath))
      .groupBy(interviewSessions.interviewId),
    db
      .select({
        destinationId: answerDestinationBackups.destinationId,
        interviewId: interviewSessions.interviewId,
        files: sql<number>`count(*)::int`,
        bytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}), 0)::bigint`,
      })
      .from(answerDestinationBackups)
      .innerJoin(answers, eq(answerDestinationBackups.answerId, answers.id))
      .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
      .where(
        and(inArray(answerDestinationBackups.destinationId, destIds), isNotNull(answers.audioPath)),
      )
      .groupBy(answerDestinationBackups.destinationId, interviewSessions.interviewId),
  ]);

  const receiptMap = new Map<string, { files: number; bytes: number }>();
  for (const row of receiptRows) {
    receiptMap.set(`${row.destinationId}:${row.interviewId}`, {
      files: Number(row.files ?? 0),
      bytes: Number(row.bytes ?? 0),
    });
  }

  for (const dest of destinations) {
    const scopeSet =
      dest.linkedInterviewIds.length > 0 ? new Set(dest.linkedInterviewIds) : null;
    let totalFiles = 0;
    let totalBytes = 0;
    let sentFiles = 0;
    let sentBytes = 0;

    for (const row of totalsRows) {
      if (scopeSet && !scopeSet.has(row.interviewId)) continue;
      totalFiles += Number(row.files ?? 0);
      totalBytes += Number(row.bytes ?? 0);
      const sent = receiptMap.get(`${dest.id}:${row.interviewId}`);
      if (sent) {
        sentFiles += sent.files;
        sentBytes += sent.bytes;
      }
    }

    result[dest.id] = {
      files: Math.max(0, totalFiles - sentFiles),
      bytes: Math.max(0, totalBytes - sentBytes),
    };
  }

  return result;
}

export async function listPurgeableArchivedAudio(options?: {
  limit?: number;
  protectedSessionIds?: string[];
}): Promise<Array<{ answerId: string; sessionId: string; audioPath: string }>> {
  const db = getDb();
  const limit = options?.limit ?? 500;
  const protectedSessionIds = options?.protectedSessionIds ?? [];
  const conds = [isNotNull(answers.audioPath), isNotNull(answers.audioArchivedAt)];
  if (protectedSessionIds.length > 0) {
    conds.push(notInArray(interviewSessions.id, protectedSessionIds));
  }

  const rows = await db
    .select({
      answerId: answers.id,
      sessionId: answers.sessionId,
      audioPath: answers.audioPath,
    })
    .from(answers)
    .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
    .where(and(...conds))
    .orderBy(asc(answers.createdAt))
    .limit(limit);

  return rows.filter((r): r is typeof r & { audioPath: string } => Boolean(r.audioPath));
}

export async function markAnswersAudioArchivedTx(input: {
  batchId: string | null;
  answerIds: string[];
  backupDestinationIds?: string[];
  clearAudioPath: boolean;
  sessionEventsToLog: Array<{
    sessionId: string;
    fileCount: number;
    freedBytes: number;
  }>;
}): Promise<void> {
  if (input.answerIds.length === 0) return;
  const db = getDb();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(answers)
      .set({
        audioArchivedAt: now,
        ...(input.batchId ? { audioArchiveBatchId: input.batchId } : {}),
        ...(input.clearAudioPath ? { audioPath: null } : {}),
      })
      .where(inArray(answers.id, input.answerIds));

    if (input.backupDestinationIds && input.backupDestinationIds.length > 0) {
      const receiptValues = input.answerIds.flatMap((answerId) =>
        input.backupDestinationIds!.map((destinationId) => ({
          answerId,
          destinationId,
          batchId: input.batchId,
          backedUpAt: now,
        })),
      );
      await tx
        .insert(answerDestinationBackups)
        .values(receiptValues)
        .onConflictDoNothing({
          target: [answerDestinationBackups.answerId, answerDestinationBackups.destinationId],
        });
    }

    if (input.sessionEventsToLog.length > 0) {
      await tx.insert(sessionEvents).values(
        input.sessionEventsToLog.map((ev) => ({
          sessionId: ev.sessionId,
          type: input.clearAudioPath ? 'audio.archived_purged' : 'audio.archived_backup',
          payload: {
            batchId: input.batchId,
            fileCount: ev.fileCount,
            freedBytes: ev.freedBytes,
          },
        })),
      );
    }
  });
}
