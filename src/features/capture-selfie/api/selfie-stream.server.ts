import 'server-only';
import { findSessionSelfieRecord } from '@/entities/session/server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { extensionForImageMime } from '@/shared/api';
import { getStorageDriverById } from '@/shared/api/server';

export async function streamSessionSelfieFromStorage(input: {
  sessionId: string;
  tenantId?: string;
  download?: boolean;
}): Promise<Result<Response, AppError>> {
  const row = await findSessionSelfieRecord(input.sessionId, input.tenantId);
  if (!row || !row.selfiePath) {
    return err(appError(ERROR_CODES.SELFIE_NOT_FOUND, 'Foto selfie tidak ditemukan.', 404));
  }
  if (!row.selfieStorageProvider) {
    return err(
      appError(
        ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED,
        'Identitas penyedia penyimpanan foto selfie tidak ditemukan.',
        500,
      ),
    );
  }

  const driverRes = getStorageDriverById(row.selfieStorageProvider);
  if (!driverRes.ok) {
    return driverRes;
  }

  const downloadRes = await driverRes.value.download({
    kind: 'image',
    key: row.selfiePath,
  });
  if (!downloadRes.ok) {
    return downloadRes;
  }
  if (!downloadRes.value) {
    return err(
      appError(ERROR_CODES.SELFIE_NOT_FOUND, 'File selfie tidak ditemukan di penyimpanan.', 404),
    );
  }

  const mime = row.selfieMime || 'image/webp';
  const ext = extensionForImageMime(mime);
  const bytes = new Uint8Array(downloadRes.value);
  const headers = new Headers({
    'Content-Type': mime,
    'Content-Length': String(bytes.byteLength),
    'Cache-Control': 'private, no-store',
  });
  if (input.download) {
    headers.set('Content-Disposition', `attachment; filename="selfie-${row.id}.${ext}"`);
  }

  return ok(new Response(bytes, { status: 200, headers }));
}
