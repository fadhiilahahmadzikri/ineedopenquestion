import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  deleteSessionAndAudioUseCase,
  listSessionAnswersWithAudioUseCase,
  streamAdminAnswerAudioUseCase,
} from '@/features/export-responses/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { getRequestId, parseUuidParam, problemResponse, requireAdminRoute } from '../_lib/handler';

export async function adminGetSessionAnswersHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { sessionId } = await context.params;
  const id = parseUuidParam(sessionId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID sesi tidak valid.', 400),
      requestId,
    );
  }

  const query = request.nextUrl.searchParams.get('q') ?? undefined;
  const payload = await listSessionAnswersWithAudioUseCase(id, query);
  if (!payload) {
    return problemResponse(
      appError(ERROR_CODES.SESSION_NOT_FOUND, 'Sesi wawancara tidak ditemukan.', 404),
      requestId,
    );
  }

  return NextResponse.json({
    totalCount: payload.totalCount,
    items: payload.items,
  });
}

export async function adminStreamAnswerAudioHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string; answerId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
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

  const download = request.nextUrl.searchParams.get('download') === '1';
  const res = await streamAdminAnswerAudioUseCase({
    sessionId: validSessionId,
    answerId: validAnswerId,
    rangeHeader: request.headers.get('range'),
    download,
  });

  if (!res.ok) {
    return problemResponse(res.error, requestId);
  }
  return res.value;
}

export async function adminDeleteSessionHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { sessionId } = await context.params;
  await deleteSessionAndAudioUseCase(sessionId);
  return new NextResponse(null, { status: 204 });
}
