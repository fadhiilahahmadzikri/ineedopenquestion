import { isPreviouslyAnsweredRecord, type ActiveAnswerRecord } from '@/entities/answer';
import type { Polarity, Question } from '@/entities/interview';
import type { CommitAnswerRequest } from '@/features/submit-answer';
import type { PendingDraft } from './types';

/** Builds the server commit payload and optimistic local record for a recorded or tapped draft. */
export function buildDraftCommitArtifacts(pending: PendingDraft): {
  payload: CommitAnswerRequest;
  nextRecord: ActiveAnswerRecord;
} {
  const inputMethod = pending.blob
    ? 'voice'
    : pending.strategy === 'text_only'
      ? 'text'
      : 'tap';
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
export function createNonVoicePendingDraft(input: {
  questionId: string;
  transcript: string;
  polarity: PendingDraft['polarity'];
  strategy: 'text_only' | 'tap_only';
}): PendingDraft {
  return {
    questionId: input.questionId,
    answerId: crypto.randomUUID(),
    blob: null,
    mime: '',
    durationMs: 0,
    audioPath: null,
    audioStorageProvider: null,
    audioSizeBytes: null,
    audioUploaded: true,
    transcript: input.transcript,
    transcriptSource: 'none',
    transcriptStatus: 'done',
    confidence: null,
    polarity: input.polarity,
    strategy: input.strategy,
    degradedReason: null,
  };
}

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

export interface StageConfirmOverlayProps {
  confirmTitle: string | undefined;
  confirmTranscript: string | null;
  confirmTranscriptStatus: ActiveAnswerRecord['transcriptStatus'];
  confirmEmptyTranscriptText: string | undefined;
  confirmPolarity: Polarity | null;
  confirmPolarityLabel: string | null;
  confirmAudioSrc: string | null;
  confirmAudioDurationMs: number | null;
}

/** Projects draft or saved-review state onto StageDrawerOverlays confirm props. */
export function buildStageConfirmOverlayProps(params: {
  draft: PendingDraft | null;
  draftAudioSrc: string | null;
  reviewingSaved: boolean;
  existingAnswer: ActiveAnswerRecord | null | undefined;
  savedAudioSrc: string | null;
  targetQuestion: Extract<Question, { type: 'open' | 'binary' }>;
  labels: {
    savedAnswerTitle: string;
    previouslyAnsweredNote: string;
    skippedAnswerNote: string;
  };
}): {
  savedPolarityLabel: string | null;
  confirmProps: StageConfirmOverlayProps;
} {
  const {
    draft,
    draftAudioSrc,
    reviewingSaved,
    existingAnswer,
    savedAudioSrc,
    targetQuestion,
    labels,
  } = params;

  const savedPolarityLabel =
    existingAnswer && targetQuestion.type === 'binary' && existingAnswer.polarity
      ? targetQuestion[existingAnswer.polarity].label
      : null;

  if (draft) {
    return {
      savedPolarityLabel,
      confirmProps: {
        confirmTitle: undefined,
        confirmTranscript: draft.transcript,
        confirmTranscriptStatus: draft.transcriptStatus,
        confirmEmptyTranscriptText: undefined,
        confirmPolarity: draft.polarity,
        confirmPolarityLabel: null,
        confirmAudioSrc: draftAudioSrc,
        confirmAudioDurationMs: draft.durationMs,
      },
    };
  }

  if (reviewingSaved && existingAnswer) {
    const confirmEmptyTranscriptText =
      existingAnswer.inputMethod === 'skip'
        ? isPreviouslyAnsweredRecord(existingAnswer)
          ? labels.previouslyAnsweredNote
          : labels.skippedAnswerNote
        : undefined;

    return {
      savedPolarityLabel,
      confirmProps: {
        confirmTitle: labels.savedAnswerTitle,
        confirmTranscript: existingAnswer.transcript,
        confirmTranscriptStatus: existingAnswer.transcriptStatus,
        confirmEmptyTranscriptText,
        confirmPolarity: existingAnswer.polarity,
        confirmPolarityLabel: savedPolarityLabel,
        confirmAudioSrc: savedAudioSrc,
        confirmAudioDurationMs: existingAnswer.audioDurationMs ?? null,
      },
    };
  }

  return {
    savedPolarityLabel,
    confirmProps: {
      confirmTitle: undefined,
      confirmTranscript: null,
      confirmTranscriptStatus: 'none',
      confirmEmptyTranscriptText: undefined,
      confirmPolarity: null,
      confirmPolarityLabel: null,
      confirmAudioSrc: null,
      confirmAudioDurationMs: null,
    },
  };
}
