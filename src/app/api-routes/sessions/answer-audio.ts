import 'server-only';
import type { NextRequest } from 'next/server';
import { streamAnswerAudioFromStorage } from '@/entities/answer/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseUuidParam,
  problemResponse,
  requireRespondentSession,
} from '../_lib/handler';

/** Streams the active respondent's own recorded answer audio for cross-check playback. */
export async function respondentStreamAnswerAudioHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string; answerId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId, answerId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId);
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const validAnswerId = parseUuidParam(answerId);
  if (!validAnswerId) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Parameter jawaban tidak valid.', 400),
      requestId,
    );
  }

  const res = await streamAnswerAudioFromStorage({
    sessionId: auth.value.id,
    answerId: validAnswerId,
    rangeHeader: request.headers.get('range'),
    download: false,
  });

  if (!res.ok) {
    return problemResponse(res.error, requestId);
  }
  return res.value;
}
