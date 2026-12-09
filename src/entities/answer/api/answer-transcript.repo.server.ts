import 'server-only';
import { and, asc, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { answers, getDb, interviews, interviewSessions } from '@/shared/lib/db';
import type { StorageProviderId } from '@/shared/api';
import type { TranscriptStatus } from '../model/types';

export interface AnswerTranscriptionJobRow {
  answerId: string;
  sessionId: string;
  interviewId: string;
  locale: string;
  questionId: string;
  transcriptStatus: TranscriptStatus;
  audioPath: string | null;
  audioStorageProvider: StorageProviderId | null;
  audioMime: string | null;
  audioArchivedAt: Date | null;
  supersededAt: Date | null;
}

export async function findAnswerForTranscription(
  sessionId: string,
  answerId: string,
  tenantId?: string,
): Promise<AnswerTranscriptionJobRow | null> {
  const db = getDb();
  const baseSelect = {
    answerId: answers.id,
    sessionId: answers.sessionId,
    interviewId: interviewSessions.interviewId,
    locale: interviewSessions.locale,
    questionId: answers.questionId,
    transcriptStatus: answers.transcriptStatus,
    audioPath: answers.audioPath,
    audioStorageProvider: answers.audioStorageProvider,
    audioMime: answers.audioMime,
    audioArchivedAt: answers.audioArchivedAt,
    supersededAt: answers.supersededAt,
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
        .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
        .where(and(eq(answers.id, answerId), eq(answers.sessionId, sessionId)))
        .limit(1);

  return row ?? null;
}

export async function markAnswerTranscriptDone(
  answerId: string,
  result: { transcript: string; confidence: number | null },
): Promise<boolean> {
  const db = getDb();
  const updated = await db
    .update(answers)
    .set({
      transcript: result.transcript,
      transcriptSource: 'server_stt',
      transcriptStatus: 'done',
      transcriptError: null,
      transcriptConfidence: result.confidence,
      transcriptUpdatedAt: new Date(),
    })
    .where(
      and(
        eq(answers.id, answerId),
        inArray(answers.transcriptStatus, ['pending', 'failed']),
      ),
    )
    .returning({ id: answers.id });

  return updated.length > 0;
}

export async function markAnswerTranscriptFailed(
  answerId: string,
  errorCode: string,
): Promise<boolean> {
  const db = getDb();
  const updated = await db
    .update(answers)
    .set({
      transcriptStatus: 'failed',
      transcriptError: errorCode,
      transcriptUpdatedAt: new Date(),
    })
    .where(
      and(
        eq(answers.id, answerId),
        inArray(answers.transcriptStatus, ['pending', 'failed']),
      ),
    )
    .returning({ id: answers.id });

  return updated.length > 0;
}

export async function resetAnswerTranscriptPending(
  sessionId: string,
  answerId: string,
): Promise<boolean> {
  const db = getDb();
  const updated = await db
    .update(answers)
    .set({
      transcriptStatus: 'pending',
      transcriptError: null,
      transcriptUpdatedAt: new Date(),
    })
    .where(
      and(
        eq(answers.id, answerId),
        eq(answers.sessionId, sessionId),
        isNotNull(answers.audioPath),
        isNull(answers.audioArchivedAt),
      ),
    )
    .returning({ id: answers.id });

  return updated.length > 0;
}

export async function listAnswersNeedingTranscription(
  staleBefore: Date,
  limit: number,
): Promise<Array<{ sessionId: string; answerId: string }>> {
  const db = getDb();
  return db
    .select({
      sessionId: answers.sessionId,
      answerId: answers.id,
    })
    .from(answers)
    .where(
      and(
        isNull(answers.supersededAt),
        isNotNull(answers.audioPath),
        isNull(answers.audioArchivedAt),
        or(
          eq(answers.transcriptStatus, 'failed'),
          and(
            eq(answers.transcriptStatus, 'pending'),
            lt(sql`coalesce(${answers.transcriptUpdatedAt}, ${answers.createdAt})`, staleBefore),
          ),
        ),
      ),
    )
    .orderBy(asc(answers.createdAt))
    .limit(limit);
}
