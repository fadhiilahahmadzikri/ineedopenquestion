import 'server-only';
import { resolveSelfieConfig } from '@/entities/interview';
import type { SessionWithInterview } from '@/entities/session/server';
import { SELFIE_MAX_BYTES } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, type Result } from '@/shared/lib/result';
import { extensionForImageMime } from '@/shared/api';
import { getActiveStorageDriver } from '@/shared/api/server';
import type { SelfieUploadRequest, SelfieUploadResponse } from './contracts';

export async function createSelfieUploadUseCase(
  session: SessionWithInterview,
  input: SelfieUploadRequest,
): Promise<Result<SelfieUploadResponse, AppError>> {
  if (session.status !== 'in_progress') {
    return err(appError(ERROR_CODES.SESSION_CLOSED, 'Sesi wawancara sudah ditutup.', 409));
  }

  const selfieConfig = resolveSelfieConfig(session.definition);
  if (selfieConfig.mode === 'disabled') {
    return err(
      appError(ERROR_CODES.FORBIDDEN, 'Wawancara ini tidak mengaktifkan fitur selfie.', 403),
    );
  }

  if (input.sizeBytes > SELFIE_MAX_BYTES) {
    return err(appError(ERROR_CODES.TOO_LARGE, 'Ukuran foto melebihi batas maksimal 5 MB.', 413));
  }

  const driverRes = await getActiveStorageDriver();
  if (!driverRes.ok) {
    return driverRes;
  }

  const ext = extensionForImageMime(input.mime);
  const objectPath = `${session.interviewId}/${session.id}/selfie-${crypto.randomUUID()}.${ext}`;

  return driverRes.value.createSignedUpload({
    kind: 'image',
    key: objectPath,
    contentType: input.mime,
    maxBytes: SELFIE_MAX_BYTES,
  });
}
