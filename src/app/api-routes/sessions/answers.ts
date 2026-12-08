import 'server-only';
import { after, NextResponse, type NextRequest } from 'next/server';
import {
  commitAnswerRequestSchema,
  commitAnswerUseCase,
  transcribeSavedAnswerUseCase,
} from '@/features/submit-answer/server';
import { RATE_LIMIT_WINDOWS } from '@/shared/config';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireRespondentSession,
} from '../_lib/handler';

export async function commitAnswerHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_WINDOWS.COMMIT_PER_MIN,
  });
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const parsed = await parseJsonBody(request, commitAnswerRequestSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await commitAnswerUseCase(auth.value, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);

  if (res.value.transcriptStatus === 'pending') {
    const answerId = parsed.value.answerId;
    after(async () => {
      await transcribeSavedAnswerUseCase(sessionId, answerId);
    });
    return NextResponse.json(res.value, { status: 202 });
  }

  return NextResponse.json(res.value);
}
