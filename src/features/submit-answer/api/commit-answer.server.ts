import 'server-only';
import { type TranscriptStatus } from '@/entities/answer';
import { commitAnswerTx, listActiveAnswers } from '@/entities/answer/server';
import {
  deriveFlow,
  isQuestionSkepticismActive,
  offPathAnswerIds,
  resolveOpenInputMode,
  type ActiveAnswer,
  type Polarity,
} from '@/entities/interview';
import { appendSessionEvents, type SessionWithInterview } from '@/entities/session/server';
import { AUDIO_MAX_BYTES, PREVIOUSLY_ANSWERED_CAPTURE_REASON } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { getStorageDriverById } from '@/shared/api/server';
import type { CommitAnswerRequest, CommitAnswerResponse } from './contracts';

export async function commitAnswerUseCase(
  session: SessionWithInterview,
  input: CommitAnswerRequest,
): Promise<Result<CommitAnswerResponse, AppError>> {
  if (session.status !== 'in_progress') {
    return err(appError(ERROR_CODES.SESSION_CLOSED, 'Session is already closed.', 409));
  }

  const def = session.definition;
  const activeRecords = await listActiveAnswers(session.id);
  const currentActive: ActiveAnswer[] = activeRecords.map((a) => ({
    questionId: a.questionId,
    polarity: a.polarity,
  }));

  const currentFlow = deriveFlow(def, currentActive);
  const question = def.questions.find((q) => q.id === input.questionId);
  if (!question || question.type === 'end' || !currentFlow.path.includes(input.questionId)) {
    return err(
      appError(ERROR_CODES.INVALID_PATH, 'Question is not on the active interview path.', 409),
    );
  }

  const priorAnswerCount = currentActive.filter((a) => a.questionId !== input.questionId).length;
  const isPreviouslyAnswered =
    input.inputMethod === 'skip' &&
    input.capture.degradedReason === PREVIOUSLY_ANSWERED_CAPTURE_REASON &&
    isQuestionSkepticismActive(def, question, priorAnswerCount);

  if (
    input.inputMethod === 'skip' &&
    !isPreviouslyAnswered &&
    (question.type !== 'open' || !question.optional)
  ) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Only optional open questions can be skipped.', 400),
    );
  }

  let resolvedPolarity: Polarity | null = input.polarity;
  let resolvedTranscript = input.transcript;
  let resolvedTranscriptSource = input.transcriptSource;
  let resolvedCaptureStrategy = input.capture.strategy;

  if (question.type === 'binary') {
    if (input.inputMethod === 'text') {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, 'Text answers are only supported for open questions.', 400),
      );
    }
    if (!resolvedPolarity) {
      return err(
        appError(
          ERROR_CODES.POLARITY_REQUIRED,
          'Please pick one of the two choices for this question.',
          422,
        ),
      );
    }
    resolvedTranscript = question[resolvedPolarity].label;
  } else {
    resolvedPolarity = null;
    if (input.inputMethod === 'text') {
      if (resolveOpenInputMode(def) === 'voice_only') {
        return err(
          appError(
            ERROR_CODES.VALIDATION_ERROR,
            'Manual text responses are not enabled for this interview.',
            400,
          ),
        );
      }
      const trimmedText = input.transcript?.trim() ?? '';
      if (!trimmedText || input.audio !== null) {
        return err(
          appError(
            ERROR_CODES.VALIDATION_ERROR,
            'Text answer requires non-empty text and no audio attachment.',
            400,
          ),
        );
      }
      resolvedTranscript = trimmedText;
      resolvedTranscriptSource = 'none';
      resolvedCaptureStrategy = 'text_only';
    }
  }

  if (input.audio) {
    const expectedPrefix = `${session.interviewId}/${session.id}/${input.answerId}.`;
    if (!input.audio.path.startsWith(expectedPrefix)) {
      return err(appError(ERROR_CODES.FORBIDDEN, 'Invalid audio path prefix.', 403));
    }

    const driverRes = getStorageDriverById(input.audio.provider);
    if (!driverRes.ok) {
      return driverRes;
    }

    const headRes = await driverRes.value.headObject({
      kind: 'audio',
      key: input.audio.path,
    });
    if (!headRes.ok) {
      return headRes;
    }
    if (!headRes.value) {
      return err(
        appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Audio object has not been uploaded yet.', 422),
      );
    }
    if (headRes.value.contentLength !== null && headRes.value.contentLength > AUDIO_MAX_BYTES) {
      return err(appError(ERROR_CODES.TOO_LARGE, 'Audio exceeds maximum allowed size.', 413));
    }
  }

  const candidateAnswers: ActiveAnswer[] = [
    ...currentActive.filter((a) => a.questionId !== input.questionId),
    { questionId: input.questionId, polarity: resolvedPolarity },
  ];

  const obsoleteIds = offPathAnswerIds(def, candidateAnswers);
  const nextFlow = deriveFlow(def, candidateAnswers);

  const hasTranscriptText = Boolean(resolvedTranscript && resolvedTranscript.trim().length > 0);
  const initialTranscriptStatus: TranscriptStatus =
    question.type === 'binary' || hasTranscriptText
      ? 'done'
      : input.inputMethod === 'voice' && input.audio
        ? 'pending'
        : 'none';

  const txRes = await commitAnswerTx({
    sessionId: session.id,
    answerId: input.answerId,
    questionId: input.questionId,
    inputMethod: input.inputMethod,
    polarity: resolvedPolarity,
    transcript: resolvedTranscript,
    transcriptSource: resolvedTranscriptSource,
    transcriptStatus: initialTranscriptStatus,
    transcriptConfidence: input.transcriptConfidence,
    audioPath: input.audio?.path ?? null,
    audioStorageProvider: input.audio?.provider ?? null,
    audioMime: input.audio?.mime ?? null,
    audioDurationMs: input.audio?.durationMs ?? null,
    audioSizeBytes: input.audio?.sizeBytes ?? null,
    captureStrategy: resolvedCaptureStrategy,
    degradedReason: input.capture.degradedReason,
    obsoleteQuestionIds: obsoleteIds,
  });

  if (!txRes.ok) {
    return txRes;
  }

  if (!txRes.value.deduplicated) {
    const wasReplacement = currentActive.some((a) => a.questionId === input.questionId);
    await appendSessionEvents(session.id, [
      {
        type: wasReplacement ? 'answer.changed' : 'answer.committed',
        payload: {
          questionId: input.questionId,
          inputMethod: input.inputMethod,
          degradedReason: input.capture.degradedReason,
          polarity: resolvedPolarity,
          strategy: input.capture.strategy,
          audioProvider: input.audio?.provider ?? null,
          supersededCount: obsoleteIds.length,
        },
      },
    ]);
  }

  return ok({
    nextQuestionId: nextFlow.currentId,
    complete: nextFlow.complete,
    supersededQuestionIds: obsoleteIds,
    transcriptStatus: txRes.value.transcriptStatus,
  });
}
