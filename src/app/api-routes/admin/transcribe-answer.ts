import 'server-only';
import { after, NextResponse, type NextRequest } from 'next/server';
import {
  queueAnswerTranscriptionRetryUseCase,
  transcribeSavedAnswerUseCase,
} from '@/features/submit-answer/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { getRequestId, parseUuidParam, problemResponse, requireAdminRoute } from '../_lib/handler';

export async function adminRetryAnswerTranscribeHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string; answerId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { sessionId, answerId } = await context.params;
  const validSessionId = parseUuidParam(sessionId);
  const validAnswerId = parseUuidParam(answerId);
  if (!validSessionId || !validAnswerId) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Parameter sesi atau jawaban tidak valid.', 400),
      requestId,
    );
  }

  const queued = await queueAnswerTranscriptionRetryUseCase(validSessionId, validAnswerId);
  if (!queued.ok) return problemResponse(queued.error, requestId);

  after(async () => {
    await transcribeSavedAnswerUseCase(validSessionId, validAnswerId, { forceRetry: true });
  });

  return NextResponse.json({ ok: true, transcriptStatus: 'pending' }, { status: 202 });
}
