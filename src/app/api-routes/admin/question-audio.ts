import 'server-only';
import { type NextRequest } from 'next/server';
import { streamAdminAudioPreviewUseCase } from '@/features/play-question-audio/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { getRequestId, problemResponse, requireAdminRoute } from '../_lib/handler';

export async function getAdminQuestionAudioPreviewHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const rawUrl = request.nextUrl.searchParams.get('url')?.trim() ?? '';
  if (!rawUrl) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Missing url parameter.', 400),
      requestId,
    );
  }

  const res = await streamAdminAudioPreviewUseCase(rawUrl, request.headers.get('range'));
  if (!res.ok) {
    return problemResponse(res.error, requestId);
  }
  return res.value;
}
