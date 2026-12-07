import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { getSessionReviewUseCase } from '@/features/submit-answer/server';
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
  return NextResponse.json(result);
}
