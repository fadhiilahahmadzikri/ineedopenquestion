import 'server-only';
import { type NextRequest } from 'next/server';
import { streamPublicQuestionAudioUseCase } from '@/features/play-question-audio/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { getRequestId, problemResponse } from '../_lib/handler';

export async function getPublicQuestionAudioHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const slug = request.nextUrl.searchParams.get('slug')?.trim() ?? '';
  const questionId = request.nextUrl.searchParams.get('questionId')?.trim() ?? '';

  if (!slug || !questionId) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Missing slug or questionId parameter.', 400),
      requestId,
    );
  }

  const res = await streamPublicQuestionAudioUseCase(
    slug,
    questionId,
    request.headers.get('range'),
  );
  if (!res.ok) {
    return problemResponse(res.error, requestId);
  }
  return res.value;
}
