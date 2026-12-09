import 'server-only';
import {
  AUDIO_MAX_BYTES,
  AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS,
  QUESTION_AUDIO_CONFIG,
} from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { proxyRangeAudioStream } from '@/shared/lib/http';
import { err, type Result } from '@/shared/lib/result';
import { getStorageDriverById } from '@/shared/api/server';
import { baseMime, extensionForMime } from '@/shared/lib/voice';
import { findAnswerAudioRecord } from './answer.repo.server';

/** Streams an answer audio object from private storage with HTTP Range support. */
export async function streamAnswerAudioFromStorage(input: {
  sessionId: string;
  answerId: string;
  tenantId?: string;
  rangeHeader: string | null;
  download?: boolean;
}): Promise<Result<Response, AppError>> {
  const row = await findAnswerAudioRecord(input.sessionId, input.answerId, input.tenantId);
  if (!row || !row.audioPath) {
    return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Rekaman audio tidak ditemukan.', 404));
  }
  if (!row.audioStorageProvider) {
    return err(
      appError(
        ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED,
        'Identitas penyedia penyimpanan audio tidak ditemukan.',
        500,
      ),
    );
  }

  const driverRes = getStorageDriverById(row.audioStorageProvider);
  if (!driverRes.ok) {
    return driverRes;
  }

  const signedUrlRes = await driverRes.value.createSignedReadUrl({
    kind: 'audio',
    key: row.audioPath,
    expiresInSeconds: AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS,
  });
  if (!signedUrlRes.ok) {
    return signedUrlRes;
  }
  if (!signedUrlRes.value) {
    return err(
      appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Rekaman audio tidak ditemukan di penyimpanan.', 404),
    );
  }

  const fallbackMime = row.audioMime ? baseMime(row.audioMime) : 'audio/webm';
  const ext = extensionForMime(fallbackMime);
  const safeQuestionId = row.questionId.replace(/[^a-zA-Z0-9_-]/g, '_');

  return proxyRangeAudioStream(signedUrlRes.value, {
    rangeHeader: input.rangeHeader,
    cacheControl: 'private, no-store',
    maxBytes: AUDIO_MAX_BYTES,
    fetchTimeoutMs: QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS,
    resolveContentType: (upstreamContentType) => {
      if (row.audioMime) return row.audioMime;
      if (upstreamContentType && upstreamContentType !== 'application/octet-stream') {
        return upstreamContentType;
      }
      return fallbackMime;
    },
    ...(input.download
      ? { contentDisposition: `attachment; filename="jawaban-${safeQuestionId}.${ext}"` }
      : {}),
  });
}
