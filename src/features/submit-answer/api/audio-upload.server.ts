import 'server-only';
import type { SessionWithInterview } from '@/entities/session/server';
import {
  ALLOWED_AUDIO_BASE_MIMES,
  AUDIO_MAX_BYTES,
} from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, type Result } from '@/shared/lib/result';
import { getActiveStorageDriver } from '@/shared/api/server';
import { baseMime, extensionForMime } from '@/shared/lib/voice';
import type { AudioUploadRequest, AudioUploadResponse } from './contracts';

export async function createAudioUploadUseCase(
  session: SessionWithInterview,
  input: AudioUploadRequest,
): Promise<Result<AudioUploadResponse, AppError>> {
  if (session.status !== 'in_progress') {
    return err(appError(ERROR_CODES.SESSION_CLOSED, 'Session is already closed.', 409));
  }

  if (input.sizeBytes > AUDIO_MAX_BYTES) {
    return err(appError(ERROR_CODES.TOO_LARGE, 'Audio exceeds 10 MiB limit.', 413));
  }

  const normalizedMime = baseMime(input.mime);
  if (!ALLOWED_AUDIO_BASE_MIMES.includes(normalizedMime as (typeof ALLOWED_AUDIO_BASE_MIMES)[number])) {
    return err(appError(ERROR_CODES.BAD_MIME, `Unsupported audio MIME: ${normalizedMime}`, 415));
  }

  const driverRes = await getActiveStorageDriver();
  if (!driverRes.ok) {
    return driverRes;
  }

  const ext = extensionForMime(normalizedMime);
  const objectPath = `${session.interviewId}/${session.id}/${input.answerId}.${ext}`;
  return driverRes.value.createSignedUpload({
    kind: 'audio',
    key: objectPath,
    contentType: normalizedMime,
    maxBytes: AUDIO_MAX_BYTES,
  });
}
