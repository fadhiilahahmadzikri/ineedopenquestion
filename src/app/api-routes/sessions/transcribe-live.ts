import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { transcribeLiveChunkUseCase } from '@/features/submit-answer/server';
import { HTTP_HEADERS, LIVE_STT_CONFIG, MIME_TYPES, RATE_LIMIT_WINDOWS } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { getRequestId, problemResponse, requireRespondentSession } from '../_lib/handler';

export async function transcribeLiveHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_WINDOWS.TRANSCRIBE_LIVE_PER_MIN,
    allowShortAuthCache: true,
  });
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const contentType = (request.headers.get(HTTP_HEADERS.CONTENT_TYPE) ?? '').toLowerCase();
  if (!contentType.includes(MIME_TYPES.AUDIO_WAV)) {
    return problemResponse(
      appError(ERROR_CODES.BAD_MIME, 'Live transcription expects audio/wav.', 415),
      requestId,
    );
  }

  const audioBuffer = await request.arrayBuffer();
  if (audioBuffer.byteLength > LIVE_STT_CONFIG.MAX_CHUNK_BYTES) {
    return problemResponse(
      appError(ERROR_CODES.TOO_LARGE, 'Live audio chunk exceeds maximum size.', 413),
      requestId,
    );
  }

  const res = await transcribeLiveChunkUseCase(auth.value, audioBuffer);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
