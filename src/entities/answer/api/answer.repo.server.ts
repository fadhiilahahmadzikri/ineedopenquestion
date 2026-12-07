import 'server-only';
import { and, asc, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { Polarity } from '@/entities/interview/@x/answer';
import { answers, getDb, interviewSessions } from '@/shared/lib/db';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type {
  ActiveAnswerRecord,
  AnswerAttemptRecord,
  InputMethod,
  TranscriptSource,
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
