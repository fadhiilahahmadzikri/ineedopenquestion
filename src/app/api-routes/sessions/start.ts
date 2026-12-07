import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { setSessionCookie } from '@/entities/session/server';
import { startSessionRequestSchema, startSessionUseCase } from '@/features/start-interview/server';
import { HTTP_HEADERS, RATE_LIMIT_WINDOWS } from '@/shared/config';
import {
  enforceRateLimit,
  getClientIp,
  getRequestId,
  parseJsonBody,
  problemResponse,
} from '../_lib/handler';
import { checkMutationOrigin } from '../_lib/origin-check';

export async function startSessionHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const originRes = checkMutationOrigin(request);
  if (!originRes.ok) return problemResponse(originRes.error, requestId);

  const rl = await enforceRateLimit(
    `start:${getClientIp(request)}`,
    RATE_LIMIT_WINDOWS.START_SESSION_PER_MIN,
  );
  if (!rl.ok) return problemResponse(rl.error, requestId);

  const parsed = await parseJsonBody(request, startSessionRequestSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const result = await startSessionUseCase(
    parsed.value,
    request.headers.get(HTTP_HEADERS.USER_AGENT),
  );
  if (!result.ok) return problemResponse(result.error, requestId);

  const response = NextResponse.json({ sessionId: result.value.sessionId }, { status: 201 });
  setSessionCookie(response, parsed.value.slug, result.value.sessionId, result.value.tokenSecret);
  return response;
}
