import 'server-only';
import { appendSessionEvents, type SessionWithInterview } from '@/entities/session/server';
import { AUDIO_BUCKET_NAME, LIVE_STT_CONFIG, MIME_TYPES, STT_TIMEOUT_MS } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import { getSttProvider } from '@/shared/lib/stt';
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';
import type { TranscribeRequest, TranscribeResponse } from './contracts';

async function runSttProvider(
  audioBuffer: ArrayBuffer,
  mime: string,
  locale: string,
): Promise<Result<{ providerId: string; transcript: string; confidence: number | null }, AppError>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STT_TIMEOUT_MS);

  try {
    const provider = getSttProvider();
    const sttRes = await provider.transcribe({
      audio: audioBuffer,
      mime,
      locale,
      signal: controller.signal,
    });

    if (!sttRes.ok) {
      serverLogger.warn('Server STT transcription failed', {
        provider: provider.id,
        code: sttRes.error.code,
        status: sttRes.error.status,
      });
      return sttRes;
    }

    const transcript = sttRes.value.text;
    if (provider.id === 'none' && transcript.length === 0) {
      serverLogger.warn('Server STT called while STT_PROVIDER=none');
    }

    return ok({
      providerId: provider.id,
      transcript,
      confidence: sttRes.value.confidence,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function transcribeAnswerUseCase(
  session: SessionWithInterview,
  input: TranscribeRequest,
): Promise<Result<TranscribeResponse, AppError>> {
  if (session.status !== 'in_progress') {
    return err(appError(ERROR_CODES.SESSION_CLOSED, 'Session is already closed.', 409));
  }

  const expectedPrefix = `${session.interviewId}/${session.id}/${input.answerId}.`;
  if (!input.audioPath.startsWith(expectedPrefix)) {
    return err(appError(ERROR_CODES.FORBIDDEN, 'Audio path does not belong to this session.', 403));
  }

  const question = session.definition.questions.find((q) => q.id === input.questionId);
  if (!question || question.type === 'end') {
    return err(appError(ERROR_CODES.INVALID_PATH, 'Invalid question id for transcription.', 400));
  }

  const supabase = getSupabaseSecretClient();
  const { data: downloaded, error } = await supabase.storage
    .from(AUDIO_BUCKET_NAME)
    .download(input.audioPath);

  if (error || !downloaded) {
    return err(
      appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Uploaded audio file could not be downloaded.', 404),
    );
  }

  const audioBuffer = await downloaded.arrayBuffer();
  const mime = input.mime || downloaded.type || 'audio/webm';
  const sttRes = await runSttProvider(audioBuffer, mime, session.definition.locale);
  if (!sttRes.ok) {
    return sttRes;
  }

  await appendSessionEvents(session.id, [
    {
      type: 'stt.fallback_used',
      payload: {
        questionId: input.questionId,
        provider: sttRes.value.providerId,
        hasText: sttRes.value.transcript.length > 0,
      },
    },
  ]);

  return ok({
    transcript: sttRes.value.transcript,
    confidence: sttRes.value.confidence,
  });
}

export async function transcribeLiveChunkUseCase(
  session: SessionWithInterview,
  audioBuffer: ArrayBuffer,
): Promise<Result<TranscribeResponse, AppError>> {
  if (session.status !== 'in_progress') {
    return err(appError(ERROR_CODES.SESSION_CLOSED, 'Session is already closed.', 409));
  }

  if (audioBuffer.byteLength === 0) {
    return ok({ transcript: '', confidence: null });
  }

  if (audioBuffer.byteLength > LIVE_STT_CONFIG.MAX_CHUNK_BYTES) {
    return err(appError(ERROR_CODES.TOO_LARGE, 'Live audio chunk exceeds maximum size.', 413));
  }

  const sttRes = await runSttProvider(
    audioBuffer,
    MIME_TYPES.AUDIO_WAV,
    session.definition.locale,
  );
  if (!sttRes.ok) {
    return sttRes;
  }

  return ok({
    transcript: sttRes.value.transcript,
    confidence: sttRes.value.confidence,
  });
}
