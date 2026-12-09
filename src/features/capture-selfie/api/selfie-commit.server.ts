import 'server-only';
import { resolveSelfieConfig } from '@/entities/interview';
import {
  updateSessionSelfieTx,
  type SessionWithInterview,
} from '@/entities/session/server';
import { SELFIE_MAX_BYTES } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import {
  getStorageDriverById,
  probeImageBinary,
  removeObjectsAcrossProviders,
  type StorageDriver,
} from '@/shared/api/server';
import type { SelfieCommitRequest, SelfieCommitResponse } from './contracts';

async function bestEffortDeleteOrphan(
  driver: StorageDriver,
  key: string,
  sessionId: string,
  reason: string,
): Promise<void> {
  const rmRes = await driver.removeObjects({ kind: 'image', keys: [key] });
  if (!rmRes.ok) {
    serverLogger.error('selfie_orphan_cleanup_failed', {
      sessionId,
      provider: driver.id,
      reason,
      code: rmRes.error.code,
    });
  }
}

export async function commitSelfieUseCase(
  session: SessionWithInterview,
  input: SelfieCommitRequest,
): Promise<Result<SelfieCommitResponse, AppError>> {
  if (session.status !== 'in_progress') {
    return err(appError(ERROR_CODES.SESSION_CLOSED, 'Sesi wawancara sudah ditutup.', 409));
  }

  const selfieConfig = resolveSelfieConfig(session.definition);
  if (selfieConfig.mode === 'disabled') {
    return err(
      appError(ERROR_CODES.FORBIDDEN, 'Wawancara ini tidak mengaktifkan fitur selfie.', 403),
    );
  }

  const expectedPrefix = `${session.interviewId}/${session.id}/selfie-`;
  if (!input.path.startsWith(expectedPrefix)) {
    return err(appError(ERROR_CODES.FORBIDDEN, 'Prefix path selfie tidak valid.', 403));
  }

  const driverRes = getStorageDriverById(input.provider);
  if (!driverRes.ok) {
    return driverRes;
  }
  const driver = driverRes.value;

  const headRes = await driver.headObject({ kind: 'image', key: input.path });
  if (!headRes.ok) return headRes;
  if (!headRes.value) {
    return err(appError(ERROR_CODES.SELFIE_NOT_FOUND, 'Foto selfie belum ditemukan di penyimpanan.', 422));
  }
  if (headRes.value.contentLength !== null && headRes.value.contentLength > SELFIE_MAX_BYTES) {
    await bestEffortDeleteOrphan(driver, input.path, session.id, 'exceeds_max_bytes_head');
    return err(appError(ERROR_CODES.TOO_LARGE, 'Ukuran foto melebihi batas maksimal 5 MB.', 413));
  }

  const downloadRes = await driver.download({ kind: 'image', key: input.path });
  if (!downloadRes.ok) return downloadRes;
  if (!downloadRes.value) {
    return err(appError(ERROR_CODES.SELFIE_NOT_FOUND, 'Foto selfie belum ditemukan di penyimpanan.', 422));
  }

  const bytes = downloadRes.value;
  if (bytes.byteLength > SELFIE_MAX_BYTES) {
    await bestEffortDeleteOrphan(driver, input.path, session.id, 'exceeds_max_bytes_body');
    return err(appError(ERROR_CODES.TOO_LARGE, 'Ukuran foto melebihi batas maksimal 5 MB.', 413));
  }

  const probeRes = probeImageBinary(bytes);
  if (!probeRes.ok) {
    await bestEffortDeleteOrphan(driver, input.path, session.id, 'invalid_image_binary');
    return probeRes;
  }

  let txRes: Awaited<ReturnType<typeof updateSessionSelfieTx>>;
  try {
    txRes = await updateSessionSelfieTx({
      sessionId: session.id,
      selfiePath: input.path,
      selfieStorageProvider: input.provider,
      selfieMime: probeRes.value.mime,
      selfieSizeBytes: bytes.byteLength,
      selfieWidth: probeRes.value.width,
      selfieHeight: probeRes.value.height,
    });
  } catch (dbErr) {
    await bestEffortDeleteOrphan(driver, input.path, session.id, 'db_persistence_threw');
    throw dbErr;
  }

  if (!txRes.ok) {
    await bestEffortDeleteOrphan(driver, input.path, session.id, 'db_persistence_rejected');
    return txRes;
  }

  const prev = txRes.value.previousSelfie;
  if (prev && !(prev.provider === input.provider && prev.key === input.path)) {
    const rmPrev = await removeObjectsAcrossProviders([
      { provider: prev.provider, kind: 'image', key: prev.key },
    ]);
    if (rmPrev.failed.length > 0) {
      serverLogger.warn('selfie_previous_cleanup_failed', {
        sessionId: session.id,
        previousProvider: prev.provider,
        code: rmPrev.failed[0]!.error.code,
      });
    }
  }

  return ok({
    selfieCapturedAt: txRes.value.selfieCapturedAt,
    width: probeRes.value.width,
    height: probeRes.value.height,
    sizeBytes: bytes.byteLength,
    mime: probeRes.value.mime,
  });
}
