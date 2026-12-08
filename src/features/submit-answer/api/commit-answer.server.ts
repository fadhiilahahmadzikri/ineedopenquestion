import 'server-only';
import { type TranscriptStatus } from '@/entities/answer';
import { commitAnswerTx, listActiveAnswers } from '@/entities/answer/server';
import { deriveFlow, offPathAnswerIds, type ActiveAnswer, type Polarity } from '@/entities/interview';
import { appendSessionEvents, type SessionWithInterview } from '@/entities/session/server';
import { AUDIO_BUCKET_NAME } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';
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

  if (input.inputMethod === 'skip' && (question.type !== 'open' || !question.optional)) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Only optional open questions can be skipped.', 400),
    );
  }

  let resolvedPolarity: Polarity | null = input.polarity;
  let resolvedTranscript = input.transcript;
  if (question.type === 'binary') {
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
  }

  if (input.audio) {
    const expectedPrefix = `${session.interviewId}/${session.id}/${input.answerId}.`;
    if (!input.audio.path.startsWith(expectedPrefix)) {
      return err(appError(ERROR_CODES.FORBIDDEN, 'Invalid audio path prefix.', 403));
    }

    const folder = `${session.interviewId}/${session.id}`;
    const filename = input.audio.path.slice(folder.length + 1);
    const supabase = getSupabaseSecretClient();
    const { data: files, error } = await supabase.storage
      .from(AUDIO_BUCKET_NAME)
      .list(folder, { search: filename, limit: 5 });

    if (error || !files?.some((f) => f.name === filename)) {
      return err(
        appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Audio object has not been uploaded yet.', 422),
      );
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
    transcriptSource: input.transcriptSource,
    transcriptStatus: initialTranscriptStatus,
    transcriptConfidence: input.transcriptConfidence,
    audioPath: input.audio?.path ?? null,
    audioMime: input.audio?.mime ?? null,
    audioDurationMs: input.audio?.durationMs ?? null,
    audioSizeBytes: input.audio?.sizeBytes ?? null,
    captureStrategy: input.capture.strategy,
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
          polarity: resolvedPolarity,
          strategy: input.capture.strategy,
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
