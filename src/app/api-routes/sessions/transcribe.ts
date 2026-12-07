import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { transcribeAnswerUseCase, transcribeRequestSchema } from '@/features/submit-answer/server';
import { RATE_LIMIT_WINDOWS } from '@/shared/config';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireRespondentSession,
} from '../_lib/handler';

export async function transcribeHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_WINDOWS.TRANSCRIBE_PER_MIN,
  });
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const parsed = await parseJsonBody(request, transcribeRequestSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await transcribeAnswerUseCase(auth.value, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
