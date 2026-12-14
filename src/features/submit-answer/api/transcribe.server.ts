import 'server-only';
import {
  findAnswerForTranscription,
  listAnswersNeedingTranscription,
  markAnswerTranscriptDone,
  markAnswerTranscriptFailed,
  resetAnswerTranscriptPending,
} from '@/entities/answer/server';
import { appendSessionEvents, type SessionWithInterview } from '@/entities/session/server';
import {
  BACKGROUND_STT_TIMEOUT_MS,
  LIVE_STT_CONFIG,
  MIME_TYPES,
  PENDING_STT_STALE_MS,
  STT_RETRY_BATCH_LIMIT,
  STT_TIMEOUT_MS,
} from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import { getStorageDriverById } from '@/shared/api/server';
import { resolveSttProviderForTenant } from '@/shared/lib/stt/index.server';
import type { TranscribeRequest, TranscribeResponse } from './contracts';

async function runSttProvider(
  audioBuffer: ArrayBuffer,
  mime: string,
  locale: string,
  timeoutMs: number = STT_TIMEOUT_MS,
  tenantId?: string,
): Promise<Result<{ providerId: string; transcript: string; confidence: number | null }, AppError>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const provider = await resolveSttProviderForTenant(tenantId);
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

  const driverRes = getStorageDriverById(input.provider);
  if (!driverRes.ok) {
    return driverRes;
  }

  const downloadRes = await driverRes.value.download({
    kind: 'audio',
    key: input.audioPath,
  });
  if (!downloadRes.ok) {
    return downloadRes;
  }
  if (!downloadRes.value) {
    return err(
      appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Uploaded audio file could not be downloaded.', 404),
    );
  }

  const bytes = downloadRes.value;
  const audioBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const mime = input.mime || 'audio/webm';
  const sttRes = await runSttProvider(
    audioBuffer,
    mime,
    session.definition.locale,
    STT_TIMEOUT_MS,
    session.tenantId,
  );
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
    STT_TIMEOUT_MS,
    session.tenantId,
  );
  if (!sttRes.ok) {
    return sttRes;
  }

  return ok({
    transcript: sttRes.value.transcript,
    confidence: sttRes.value.confidence,
  });
}

async function failSavedAnswerTranscription(
  sessionId: string,
  answerId: string,
  questionId: string,
  errorCode: string,
): Promise<void> {
  await markAnswerTranscriptFailed(answerId, errorCode);
  await appendSessionEvents(sessionId, [
    {
      type: 'stt.failed',
      payload: { questionId, answerId, code: errorCode, background: true },
    },
  ]).catch(() => {});
}

export async function transcribeSavedAnswerUseCase(
  sessionId: string,
  answerId: string,
  options?: { forceRetry?: boolean },
): Promise<Result<{ status: 'done' | 'skipped' }, AppError>> {
  try {
    const row = await findAnswerForTranscription(sessionId, answerId);
    if (!row) {
      return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Answer record not found.', 404));
    }

    if (!options?.forceRetry) {
      if (row.supersededAt || row.transcriptStatus === 'done') {
        return ok({ status: 'skipped' });
      }
    }

    if (!row.audioPath || !row.audioStorageProvider || row.audioArchivedAt) {
      await failSavedAnswerTranscription(
        sessionId,
        answerId,
        row.questionId,
        ERROR_CODES.AUDIO_NOT_FOUND,
      );
      return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Answer audio is unavailable.', 404));
    }

    const expectedPrefix = `${row.interviewId}/${row.sessionId}/${row.answerId}.`;
    if (!row.audioPath.startsWith(expectedPrefix)) {
      await failSavedAnswerTranscription(sessionId, answerId, row.questionId, ERROR_CODES.FORBIDDEN);
      return err(appError(ERROR_CODES.FORBIDDEN, 'Audio path does not belong to this session.', 403));
    }

    const driverRes = getStorageDriverById(row.audioStorageProvider);
    if (!driverRes.ok) {
      await failSavedAnswerTranscription(
        sessionId,
        answerId,
        row.questionId,
        driverRes.error.code,
      );
      return driverRes;
    }

    const downloadRes = await driverRes.value.download({
      kind: 'audio',
      key: row.audioPath,
    });
    if (!downloadRes.ok) {
      await failSavedAnswerTranscription(
        sessionId,
        answerId,
        row.questionId,
        downloadRes.error.code,
      );
      return downloadRes;
    }
    if (!downloadRes.value) {
      await failSavedAnswerTranscription(
        sessionId,
        answerId,
        row.questionId,
        ERROR_CODES.AUDIO_NOT_FOUND,
      );
      return err(
        appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Uploaded audio file could not be downloaded.', 404),
      );
    }

    const bytes = downloadRes.value;
    const audioBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    const mime = row.audioMime || 'audio/webm';
    const sttRes = await runSttProvider(
      audioBuffer,
      mime,
      row.locale,
      BACKGROUND_STT_TIMEOUT_MS,
      row.tenantId,
    );

    if (!sttRes.ok) {
      await failSavedAnswerTranscription(sessionId, answerId, row.questionId, sttRes.error.code);
      return sttRes;
    }

    const updated = await markAnswerTranscriptDone(answerId, {
      transcript: sttRes.value.transcript,
      confidence: sttRes.value.confidence,
    });

    if (updated) {
      await appendSessionEvents(sessionId, [
        {
          type: 'stt.fallback_used',
          payload: {
            questionId: row.questionId,
            answerId,
            provider: sttRes.value.providerId,
            hasText: sttRes.value.transcript.length > 0,
            background: true,
          },
        },
      ]).catch(() => {});
    }

    return ok({ status: 'done' });
  } catch (error) {
    serverLogger.error('Unexpected background transcription failure', {
      sessionId,
      answerId,
      error: error instanceof Error ? error.message : String(error),
    });
    await markAnswerTranscriptFailed(answerId, ERROR_CODES.INTERNAL_ERROR).catch(() => {});
    return err(
      appError(ERROR_CODES.INTERNAL_ERROR, 'Unexpected background transcription error.', 500),
    );
  }
}

export async function queueAnswerTranscriptionRetryUseCase(
  sessionId: string,
  answerId: string,
  tenantId?: string,
): Promise<Result<{ queued: true }, AppError>> {
  const row = await findAnswerForTranscription(sessionId, answerId, tenantId);
  if (!row) {
    return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Jawaban tidak ditemukan.', 404));
  }
  if (!row.audioPath || row.audioArchivedAt) {
    return err(
      appError(
        ERROR_CODES.AUDIO_NOT_FOUND,
        'Audio jawaban tidak tersedia atau sudah dihapus dari penyimpanan.',
        409,
      ),
    );
  }
  const reset = await resetAnswerTranscriptPending(sessionId, answerId);
  if (!reset) {
    return err(appError(ERROR_CODES.INTERNAL_ERROR, 'Gagal mengatur ulang status transkrip.', 500));
  }
  return ok({ queued: true });
}

export async function retryPendingOrFailedTranscriptionsUseCase(
  limit: number = STT_RETRY_BATCH_LIMIT,
): Promise<{ retried: number; succeeded: number; failed: number }> {
  const staleBefore = new Date(Date.now() - PENDING_STT_STALE_MS);
  const candidates = await listAnswersNeedingTranscription(staleBefore, limit);
  let succeeded = 0;
  let failed = 0;

  for (const item of candidates) {
    await resetAnswerTranscriptPending(item.sessionId, item.answerId);
    const res = await transcribeSavedAnswerUseCase(item.sessionId, item.answerId, {
      forceRetry: true,
    });
    if (res.ok) {
      succeeded += 1;
    } else {
      failed += 1;
    }
  }

  return { retried: candidates.length, succeeded, failed };
}
