import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { completeSessionUseCase } from '@/features/complete-interview/server';
import { getRequestId, problemResponse, requireRespondentSession } from '../_lib/handler';

export async function completeSessionHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId, { checkOrigin: true });
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const res = await completeSessionUseCase(auth.value);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
