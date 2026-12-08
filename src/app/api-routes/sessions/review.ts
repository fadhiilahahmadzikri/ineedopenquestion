import 'server-only';
import { after, NextResponse, type NextRequest } from 'next/server';
import { getSessionReviewUseCase, transcribeSavedAnswerUseCase } from '@/features/submit-answer/server';
import { getRequestId, problemResponse, requireRespondentSession } from '../_lib/handler';

export async function reviewSessionHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId);
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const result = await getSessionReviewUseCase(auth.value);
  if (result.stalePendingAnswerIds.length > 0) {
    const staleIds = result.stalePendingAnswerIds;
    after(async () => {
      for (const answerId of staleIds) {
        await transcribeSavedAnswerUseCase(sessionId, answerId);
      }
    });
  }

  return NextResponse.json({ items: result.items });
}
