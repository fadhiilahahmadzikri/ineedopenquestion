import 'server-only';
import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Polarity } from '@/entities/interview/@x/answer';
import {
  answers,
  getDb,
  interviews,
  interviewSessions,
  interviewVersions,
  sessionEvents,
} from '@/shared/lib/db';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type {
  ActiveAnswerRecord,
  AnswerAttemptRecord,
  AudioStorageStats,
  InputMethod,
  TranscriptSource,
  UnarchivedAudioCandidate,
} from '../model/types';

function mapRowToActive(row: typeof answers.$inferSelect): ActiveAnswerRecord {
  return {
    id: row.id,
    questionId: row.questionId,
    inputMethod: row.inputMethod,
    polarity: row.polarity,
    transcript: row.transcript,
    transcriptSource: row.transcriptSource,
    transcriptConfidence: row.transcriptConfidence,
    audioPath: row.audioPath,
    audioMime: row.audioMime,
    audioDurationMs: row.audioDurationMs,
    audioSizeBytes: row.audioSizeBytes,
    audioArchivedAt: row.audioArchivedAt ? row.audioArchivedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listActiveAnswers(sessionId: string): Promise<ActiveAnswerRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(answers)
    .where(and(eq(answers.sessionId, sessionId), isNull(answers.supersededAt)))
    .orderBy(asc(answers.createdAt));

  return rows.map(mapRowToActive);
}

export async function listAllAnswersForSession(
  sessionId: string,
): Promise<AnswerAttemptRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(answers)
    .where(eq(answers.sessionId, sessionId))
    .orderBy(desc(answers.createdAt));

  return rows.map((row) => ({
    ...mapRowToActive(row),
    supersededAt: row.supersededAt ? row.supersededAt.toISOString() : null,
    supersededReason:
      row.supersededReason === 'replaced' || row.supersededReason === 'branch_changed'
        ? row.supersededReason
        : null,
  }));
}

export async function listAudioPathsForSession(sessionId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ audioPath: answers.audioPath })
    .from(answers)
    .where(and(eq(answers.sessionId, sessionId), isNotNull(answers.audioPath)));

  return rows.map((r) => r.audioPath).filter((p): p is string => Boolean(p));
}

export async function listAllReferencedAudioPaths(): Promise<Set<string>> {
  const db = getDb();
  const rows = await db
    .select({ audioPath: answers.audioPath })
    .from(answers)
    .where(isNotNull(answers.audioPath));

  return new Set(rows.map((r) => r.audioPath).filter((p): p is string => Boolean(p)));
}

export interface CommitAnswerInput {
  sessionId: string;
  answerId: string;
  questionId: string;
  inputMethod: InputMethod;
  polarity: Polarity | null;
  transcript: string | null;
  transcriptSource: TranscriptSource;
  transcriptConfidence: number | null;
  audioPath: string | null;
  audioMime: string | null;
  audioDurationMs: number | null;
  audioSizeBytes: number | null;
  captureStrategy: string | null;
  degradedReason: string | null;
  obsoleteQuestionIds: string[];
}

export async function commitAnswerTx(
  input: CommitAnswerInput,
): Promise<Result<{ deduplicated: boolean }, ReturnType<typeof appError>>> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [sessionRow] = await tx
      .select({ status: interviewSessions.status })
      .from(interviewSessions)
      .where(eq(interviewSessions.id, input.sessionId))
      .for('update');

    if (!sessionRow) {
      return err(appError(ERROR_CODES.SESSION_NOT_FOUND, 'Session not found.', 404));
    }
    if (sessionRow.status !== 'in_progress') {
      return err(appError(ERROR_CODES.SESSION_CLOSED, 'Session is already closed.', 409));
    }

    const [existing] = await tx
      .select({ id: answers.id })
      .from(answers)
      .where(eq(answers.id, input.answerId))
      .limit(1);

    if (existing) {
      return ok({ deduplicated: true });
    }

    const now = new Date();
    await tx
      .update(answers)
      .set({
        supersededAt: now,
        supersededReason: 'replaced',
      })
      .where(
        and(
          eq(answers.sessionId, input.sessionId),
          eq(answers.questionId, input.questionId),
          isNull(answers.supersededAt),
        ),
      );

    if (input.obsoleteQuestionIds.length > 0) {
      await tx
        .update(answers)
        .set({
          supersededAt: now,
          supersededReason: 'branch_changed',
        })
        .where(
          and(
            eq(answers.sessionId, input.sessionId),
            inArray(answers.questionId, input.obsoleteQuestionIds),
            isNull(answers.supersededAt),
          ),
        );
    }

    await tx.insert(answers).values({
      id: input.answerId,
      sessionId: input.sessionId,
      questionId: input.questionId,
      inputMethod: input.inputMethod,
      polarity: input.polarity,
      transcript: input.transcript,
      transcriptSource: input.transcriptSource,
      transcriptConfidence: input.transcriptConfidence,
      audioPath: input.audioPath,
      audioMime: input.audioMime,
      audioDurationMs: input.audioDurationMs,
      audioSizeBytes: input.audioSizeBytes,
      captureStrategy: input.captureStrategy,
      degradedReason: input.degradedReason,
    });

    await tx
      .update(interviewSessions)
      .set({ lastSeenAt: now })
      .where(eq(interviewSessions.id, input.sessionId));

    return ok({ deduplicated: false });
  });
}

export async function getAudioStorageStats(interviewId?: string): Promise<AudioStorageStats> {
  const db = getDb();
  const baseConds = [isNotNull(answers.audioPath)];
  if (interviewId) {
    baseConds.push(eq(interviews.id, interviewId));
  }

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
      archivedStillInStorageCount: sql<number>`count(*) filter (where ${answers.audioArchivedAt} is not null)::int`,
      archivedStillInStorageBytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}) filter (where ${answers.audioArchivedAt} is not null), 0)::bigint`,
    })
    .from(answers)
    .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
    .innerJoin(interviewVersions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .innerJoin(interviews, eq(interviewVersions.interviewId, interviews.id))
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
  includeAbandoned: boolean;
  includeSuperseded: boolean;
  limit: number;
}): Promise<UnarchivedAudioCandidate[]> {
  const db = getDb();
  const statuses: Array<'completed' | 'abandoned'> = options.includeAbandoned
    ? ['completed', 'abandoned']
    : ['completed'];

  const conditions = [
    isNotNull(answers.audioPath),
    isNull(answers.audioArchivedAt),
    inArray(interviewSessions.status, statuses),
  ];

  if (options.interviewId) {
    conditions.push(eq(interviews.id, options.interviewId));
  }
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
      interviewVersion: interviewVersions.version,
      definition: interviewVersions.definition,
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
    .innerJoin(interviewVersions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .innerJoin(interviews, eq(interviewVersions.interviewId, interviews.id))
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
      interviewVersion: r.interviewVersion,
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

export async function listPurgeableArchivedAudio(limit = 500): Promise<
  Array<{ answerId: string; sessionId: string; audioPath: string }>
> {
  const db = getDb();
  const rows = await db
    .select({
      answerId: answers.id,
      sessionId: answers.sessionId,
      audioPath: answers.audioPath,
    })
    .from(answers)
    .where(and(isNotNull(answers.audioPath), isNotNull(answers.audioArchivedAt)))
    .orderBy(asc(answers.createdAt))
    .limit(limit);

  return rows.filter((r): r is typeof r & { audioPath: string } => Boolean(r.audioPath));
}

export async function markAnswersAudioArchivedTx(input: {
  batchId: string | null;
  answerIds: string[];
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
