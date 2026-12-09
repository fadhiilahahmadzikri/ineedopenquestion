import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  commitSelfieUseCase,
  createSelfieUploadUseCase,
  selfieCommitRequestSchema,
  selfieUploadRequestSchema,
  streamSessionSelfieFromStorage,
} from '@/features/capture-selfie/server';
import { RATE_LIMIT_WINDOWS } from '@/shared/config';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireRespondentSession,
} from '../_lib/handler';

export async function selfieUploadHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_WINDOWS.SELFIE_UPLOAD_PER_MIN,
  });
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const parsed = await parseJsonBody(request, selfieUploadRequestSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await createSelfieUploadUseCase(auth.value, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function selfieCommitHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_WINDOWS.SELFIE_COMMIT_PER_MIN,
  });
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const parsed = await parseJsonBody(request, selfieCommitRequestSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await commitSelfieUseCase(auth.value, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function respondentStreamSelfieHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId);
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const res = await streamSessionSelfieFromStorage({
    sessionId: auth.value.id,
    download: false,
  });
  if (!res.ok) return problemResponse(res.error, requestId);
  return res.value;
}
