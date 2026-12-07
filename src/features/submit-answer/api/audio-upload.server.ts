import 'server-only';
import type { SessionWithInterview } from '@/entities/session/server';
import {
  ALLOWED_AUDIO_BASE_MIMES,
  AUDIO_BUCKET_NAME,
  AUDIO_MAX_BYTES,
} from '@/shared/config';
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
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

  const ext = extensionForMime(normalizedMime);
  const objectPath = `${session.interviewId}/${session.id}/${input.answerId}.${ext}`;
  const supabase = getSupabaseSecretClient();

  const { data, error } = await supabase.storage
    .from(AUDIO_BUCKET_NAME)
    .createSignedUploadUrl(objectPath);

  if (error || !data) {
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        error?.message ?? 'Failed to issue signed upload URL.',
        500,
      ),
    );
  }

  return ok({
    path: data.path,
    token: data.token,
  });
}
