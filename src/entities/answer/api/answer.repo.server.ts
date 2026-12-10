import 'server-only';
import { and, asc, desc, eq, inArray, isNotNull, isNull, notInArray } from 'drizzle-orm';
import type { Polarity } from '@/entities/interview/@x/answer';
import { answers, getDb, interviews, interviewSessions } from '@/shared/lib/db';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { StorageProviderId } from '@/shared/api';
import type { SessionStatus } from '@/shared/config';
import type {
  ActiveAnswerRecord,
  AnswerAttemptRecord,
  InputMethod,
  TranscriptSource,
  TranscriptStatus,
} from '../model/types';

function mapRowToActive(row: typeof answers.$inferSelect): ActiveAnswerRecord {
  return {
    id: row.id,
    questionId: row.questionId,
    inputMethod: row.inputMethod,
    polarity: row.polarity,
    transcript: row.transcript,
    transcriptSource: row.transcriptSource,
    transcriptStatus: row.transcriptStatus,
    transcriptError: row.transcriptError,
    transcriptConfidence: row.transcriptConfidence,
    audioPath: row.audioPath,
    audioStorageProvider: row.audioStorageProvider,
    audioMime: row.audioMime,
    audioDurationMs: row.audioDurationMs,
    audioSizeBytes: row.audioSizeBytes,
    audioArchivedAt: row.audioArchivedAt ? row.audioArchivedAt.toISOString() : null,
    degradedReason: row.degradedReason,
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

function mapRowToAttempt(row: typeof answers.$inferSelect): AnswerAttemptRecord {
  return {
    ...mapRowToActive(row),
    supersededAt: row.supersededAt ? row.supersededAt.toISOString() : null,
    supersededReason:
      row.supersededReason === 'replaced' || row.supersededReason === 'branch_changed'
        ? row.supersededReason
        : null,
  };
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

  return rows.map(mapRowToAttempt);
}

export async function listAnswersForSessionIds(
  sessionIds: string[],
  includeHistory: boolean,
): Promise<Map<string, AnswerAttemptRecord[]>> {
  const grouped = new Map<string, AnswerAttemptRecord[]>();
  if (sessionIds.length === 0) return grouped;

  const db = getDb();
  const conditions = [inArray(answers.sessionId, sessionIds)];
  if (!includeHistory) {
    conditions.push(isNull(answers.supersededAt));
  }

  const rows = await db
    .select()
    .from(answers)
    .where(and(...conditions))
    .orderBy(asc(answers.createdAt));

  for (const row of rows) {
    const existing = grouped.get(row.sessionId) ?? [];
    existing.push(mapRowToAttempt(row));
    grouped.set(row.sessionId, existing);
  }
  return grouped;
}

export async function findAnswerAudioRecord(
  sessionId: string,
  answerId: string,
  tenantId?: string,
): Promise<{
  id: string;
  questionId: string;
  audioPath: string | null;
  audioStorageProvider: StorageProviderId | null;
  audioMime: string | null;
  audioSizeBytes: number | null;
} | null> {
  const db = getDb();
  const baseSelect = {
    id: answers.id,
    questionId: answers.questionId,
    audioPath: answers.audioPath,
    audioStorageProvider: answers.audioStorageProvider,
    audioMime: answers.audioMime,
    audioSizeBytes: answers.audioSizeBytes,
  };
  const [row] = tenantId
    ? await db
        .select(baseSelect)
        .from(answers)
        .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .where(
          and(
            eq(answers.id, answerId),
            eq(answers.sessionId, sessionId),
            eq(interviews.tenantId, tenantId),
          ),
        )
        .limit(1)
    : await db
        .select(baseSelect)
        .from(answers)
        .where(and(eq(answers.id, answerId), eq(answers.sessionId, sessionId)))
        .limit(1);

  return row ?? null;
}

export async function listAudioPathsForSessionIds(
  sessionIds: string[],
  tenantId?: string,
): Promise<Array<{ provider: StorageProviderId; key: string }>> {
  if (sessionIds.length === 0) return [];
  const db = getDb();
  const conds = [inArray(answers.sessionId, sessionIds), isNotNull(answers.audioPath)];
  if (tenantId) conds.push(eq(interviews.tenantId, tenantId));

  const rows = tenantId
    ? await db
        .select({
          audioPath: answers.audioPath,
          audioStorageProvider: answers.audioStorageProvider,
        })
        .from(answers)
        .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .where(and(...conds))
    : await db
        .select({
          audioPath: answers.audioPath,
          audioStorageProvider: answers.audioStorageProvider,
        })
        .from(answers)
        .where(and(...conds));

  const unique = new Map<string, { provider: StorageProviderId; key: string }>();
  for (const row of rows) {
    if (row.audioPath && row.audioStorageProvider) {
      unique.set(`${row.audioStorageProvider}:${row.audioPath}`, {
        provider: row.audioStorageProvider,
        key: row.audioPath,
      });
    }
  }
  return Array.from(unique.values());
}

export async function listAudioPathsForSession(
  sessionId: string,
  tenantId?: string,
): Promise<Array<{ provider: StorageProviderId; key: string }>> {
  return listAudioPathsForSessionIds([sessionId], tenantId);
}

export async function listAudioPathsForInterview(
  interviewId: string,
  tenantId?: string,
): Promise<Array<{ provider: StorageProviderId; key: string }>> {
  const db = getDb();
  const conds = [eq(interviewSessions.interviewId, interviewId), isNotNull(answers.audioPath)];
  if (tenantId) conds.push(eq(interviews.tenantId, tenantId));
  const rows = await db
    .select({
      audioPath: answers.audioPath,
      audioStorageProvider: answers.audioStorageProvider,
    })
    .from(answers)
    .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(and(...conds));

  const unique = new Map<string, { provider: StorageProviderId; key: string }>();
  for (const row of rows) {
    if (row.audioPath && row.audioStorageProvider) {
      unique.set(`${row.audioStorageProvider}:${row.audioPath}`, {
        provider: row.audioStorageProvider,
        key: row.audioPath,
      });
    }
  }
  return Array.from(unique.values());
}

export async function listAllReferencedAudioPaths(
  provider?: StorageProviderId,
): Promise<Set<string>> {
  const db = getDb();
  const conds = [isNotNull(answers.audioPath)];
  if (provider) {
    conds.push(eq(answers.audioStorageProvider, provider));
  }
  const rows = await db
    .select({ audioPath: answers.audioPath })
    .from(answers)
    .where(and(...conds));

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
  transcriptStatus: TranscriptStatus;
  transcriptConfidence: number | null;
  audioPath: string | null;
  audioStorageProvider: StorageProviderId | null;
  audioMime: string | null;
  audioDurationMs: number | null;
  audioSizeBytes: number | null;
  captureStrategy: string | null;
  degradedReason: string | null;
  obsoleteQuestionIds: string[];
}

export async function commitAnswerTx(
  input: CommitAnswerInput,
): Promise<Result<{ deduplicated: boolean; transcriptStatus: TranscriptStatus }, ReturnType<typeof appError>>> {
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
      .select({ id: answers.id, transcriptStatus: answers.transcriptStatus })
      .from(answers)
      .where(eq(answers.id, input.answerId))
      .limit(1);

    if (existing) {
      return ok({ deduplicated: true, transcriptStatus: existing.transcriptStatus });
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
      transcriptStatus: input.transcriptStatus,
      transcriptError: null,
      transcriptUpdatedAt: input.transcriptStatus === 'done' ? now : null,
      transcriptConfidence: input.transcriptConfidence,
      audioPath: input.audioPath,
      audioStorageProvider: input.audioStorageProvider,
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

    return ok({ deduplicated: false, transcriptStatus: input.transcriptStatus });
  });
}

export interface ProviderAnswerAudioRef {
  answerId: string;
  audioPath: string;
  audioMime: string | null;
  audioArchivedAt: Date | null;
  sessionId: string;
  sessionStatus: SessionStatus;
  interviewId: string;
  interviewTitle: string;
}

const UNLINK_ANSWER_AUDIO_VALUES = {
  audioPath: null,
  audioStorageProvider: null,
} as const;

export async function listProviderAnswerAudioRefs(
  provider: StorageProviderId,
  options?: { tenantId?: string; protectedSessionIds?: string[] },
): Promise<ProviderAnswerAudioRef[]> {
  const db = getDb();
  const conds = [eq(answers.audioStorageProvider, provider), isNotNull(answers.audioPath)];
  if (options?.tenantId) {
    conds.push(eq(interviews.tenantId, options.tenantId));
  }
  if (options?.protectedSessionIds && options.protectedSessionIds.length > 0) {
    conds.push(notInArray(interviewSessions.id, options.protectedSessionIds));
  }

  const rows = await db
    .select({
      answerId: answers.id,
      audioPath: answers.audioPath,
      audioMime: answers.audioMime,
      audioArchivedAt: answers.audioArchivedAt,
      sessionId: interviewSessions.id,
      sessionStatus: interviewSessions.status,
      interviewId: interviews.id,
      interviewTitle: interviews.title,
    })
    .from(answers)
    .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(and(...conds));

  return rows.filter(
    (r): r is ProviderAnswerAudioRef => Boolean(r.audioPath),
  );
}

export async function renameAnswerAudioPathForProvider(
  provider: StorageProviderId,
  oldPath: string,
  newPath: string,
): Promise<number> {
  const db = getDb();
  const updated = await db
    .update(answers)
    .set({ audioPath: newPath })
    .where(and(eq(answers.audioStorageProvider, provider), eq(answers.audioPath, oldPath)))
    .returning({ id: answers.id });
  return updated.length;
}

export async function syncAnswerAudioMetadataByPath(
  provider: StorageProviderId,
  audioPath: string,
  meta: { mime: string | null; sizeBytes: number | null },
): Promise<number> {
  const db = getDb();
  const updated = await db
    .update(answers)
    .set({
      ...(meta.mime ? { audioMime: meta.mime } : {}),
      ...(meta.sizeBytes !== null ? { audioSizeBytes: meta.sizeBytes } : {}),
    })
    .where(and(eq(answers.audioStorageProvider, provider), eq(answers.audioPath, audioPath)))
    .returning({ id: answers.id });
  return updated.length;
}

export async function clearAnswerAudioReferencesByPaths(
  provider: StorageProviderId,
  paths: string[],
): Promise<number> {
  if (paths.length === 0) return 0;
  const db = getDb();
  const updated = await db
    .update(answers)
    .set(UNLINK_ANSWER_AUDIO_VALUES)
    .where(and(eq(answers.audioStorageProvider, provider), inArray(answers.audioPath, paths)))
    .returning({ id: answers.id });
  return updated.length;
}

export async function clearAnswerAudioReferencesByIds(
  provider: StorageProviderId,
  answerIds: string[],
): Promise<number> {
  if (answerIds.length === 0) return 0;
  const db = getDb();
  const updated = await db
    .update(answers)
    .set(UNLINK_ANSWER_AUDIO_VALUES)
    .where(and(eq(answers.audioStorageProvider, provider), inArray(answers.id, answerIds)))
    .returning({ id: answers.id });
  return updated.length;
}

export async function listAudioPathsForAnswerIds(
  answerIds: string[],
): Promise<Array<{ provider: StorageProviderId; key: string }>> {
  if (answerIds.length === 0) return [];
  const db = getDb();
  const rows = await db
    .select({
      audioPath: answers.audioPath,
      audioStorageProvider: answers.audioStorageProvider,
    })
    .from(answers)
    .where(and(inArray(answers.id, answerIds), isNotNull(answers.audioPath)));

  return rows
    .filter((r): r is { audioPath: string; audioStorageProvider: StorageProviderId } =>
      Boolean(r.audioPath && r.audioStorageProvider),
    )
    .map((r) => ({ provider: r.audioStorageProvider, key: r.audioPath }));
}
