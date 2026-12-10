import type { ActiveAnswerRecord } from '@/entities/answer';
import type { CommitAnswerRequest } from '@/features/submit-answer';
import type { PendingDraft } from './types';

/** Builds the server commit payload and optimistic local record for a recorded or tapped draft. */
export function buildDraftCommitArtifacts(pending: PendingDraft): {
  payload: CommitAnswerRequest;
  nextRecord: ActiveAnswerRecord;
} {
  const inputMethod = pending.blob ? 'voice' : 'tap';
  const payload: CommitAnswerRequest = {
    answerId: pending.answerId,
    questionId: pending.questionId,
    inputMethod,
    polarity: pending.polarity,
    transcript: pending.transcript,
    transcriptSource: pending.transcriptSource,
    transcriptConfidence: pending.confidence,
    audio:
      pending.audioPath && pending.audioStorageProvider
        ? {
            provider: pending.audioStorageProvider,
            path: pending.audioPath,
            mime: pending.mime,
            durationMs: pending.durationMs,
            sizeBytes: pending.audioSizeBytes ?? pending.blob?.size ?? 0,
          }
        : null,
    capture: {
      strategy: pending.strategy,
      degradedReason: pending.degradedReason,
    },
  };

  const nextRecord: ActiveAnswerRecord = {
    id: pending.answerId,
    questionId: pending.questionId,
    inputMethod,
    polarity: pending.polarity,
    transcript: pending.transcript,
    transcriptSource: pending.transcriptSource,
    transcriptStatus: pending.transcriptStatus,
    transcriptError: null,
    transcriptConfidence: pending.confidence,
    audioPath: pending.audioPath,
    audioStorageProvider: pending.audioStorageProvider,
    audioMime: pending.mime || null,
    audioDurationMs: pending.durationMs,
    audioSizeBytes: pending.audioSizeBytes ?? pending.blob?.size ?? null,
    audioArchivedAt: null,
    degradedReason: pending.degradedReason,
    createdAt: new Date().toISOString(),
  };

  return { payload, nextRecord };
}

/** Builds the server commit payload and optimistic local record for a skipped or previously answered question. */
export function buildSkipCommitArtifacts(
  questionId: string,
  degradedReason: string | null,
): {
  payload: CommitAnswerRequest;
  nextRecord: ActiveAnswerRecord;
} {
  const answerId = crypto.randomUUID();
  const payload: CommitAnswerRequest = {
    answerId,
    questionId,
    inputMethod: 'skip',
    polarity: null,
    transcript: null,
    transcriptSource: 'none',
    transcriptConfidence: null,
    audio: null,
    capture: { strategy: 'tap_only', degradedReason },
  };

  const nextRecord: ActiveAnswerRecord = {
    id: answerId,
    questionId,
    inputMethod: 'skip',
    polarity: null,
    transcript: null,
    transcriptSource: 'none',
    transcriptStatus: 'none',
    transcriptError: null,
    transcriptConfidence: null,
    audioPath: null,
    audioStorageProvider: null,
    audioMime: null,
    audioDurationMs: null,
    audioSizeBytes: null,
    audioArchivedAt: null,
    degradedReason,
    createdAt: new Date().toISOString(),
  };

  return { payload, nextRecord };
}
