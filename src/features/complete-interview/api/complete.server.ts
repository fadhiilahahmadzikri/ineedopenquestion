import 'server-only';
import { listActiveAnswers } from '@/entities/answer/server';
import { deriveFlow, resolveSelfieConfig } from '@/entities/interview';
import {
  appendSessionEvents,
  markSessionCompleted,
  type SessionWithInterview,
} from '@/entities/session/server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export async function completeSessionUseCase(
  session: SessionWithInterview,
): Promise<Result<{ ok: true }, AppError>> {
  if (session.status === 'completed') {
    return ok({ ok: true });
  }
  if (session.status !== 'in_progress') {
    return err(appError(ERROR_CODES.SESSION_CLOSED, 'Session cannot be completed.', 409));
  }

  const active = await listActiveAnswers(session.id);
  const flow = deriveFlow(
    session.definition,
    active.map((a) => ({ questionId: a.questionId, polarity: a.polarity })),
  );

  if (!flow.complete) {
    return err(
      appError(
        ERROR_CODES.INCOMPLETE_FLOW,
        'Cannot complete interview before reaching the end.',
        422,
      ),
    );
  }

  const selfieConfig = resolveSelfieConfig(session.definition);
  if (selfieConfig.mode === 'required' && !session.selfiePath) {
    return err(
      appError(
        ERROR_CODES.SELFIE_REQUIRED,
        'Foto selfie wajib diambil sebelum menyelesaikan wawancara.',
        422,
      ),
    );
  }

  await markSessionCompleted(session.id);
  await appendSessionEvents(session.id, [
    {
      type: 'session.completed',
      payload: { answeredCount: active.length },
    },
  ]);

  return ok({ ok: true });
}
