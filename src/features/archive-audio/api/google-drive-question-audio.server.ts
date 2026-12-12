import 'server-only';
import { getInterviewByIdForAdmin } from '@/entities/interview/server';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { canonicalizeAudioMime, detectAudioMimeFromBytes, extensionForMime } from '@/shared/lib/voice';
import {
  listDecryptedGoogleDriveDestinations,
  type DecryptedDestination,
} from './destinations.server';
import {
  GoogleDriveTransport,
  type GoogleDriveAudioUploadStage,
} from './transports/google-drive.transport';

export interface UploadQuestionAudioToGoogleDriveInput {
  tenantId: string;
  isMasterAdmin?: boolean;
  destinationId?: string;
  interviewId?: string;
  questionId: string;
  bytes: Uint8Array;
  declaredMimeType: string;
  originalFilename?: string;
  onProgress?: (stage: GoogleDriveAudioUploadStage, message: string) => void;
}

export interface UploadQuestionAudioToGoogleDriveResult {
  fileId: string;
  shareUrl: string;
  fileName: string;
  folderName: string;
  destinationId: string;
  destinationName: string;
  accountEmail?: string;
}

export interface PreparedQuestionAudioUpload {
  destination: DecryptedDestination;
  refreshToken: string;
  folderId: string;
  folderName: string;
  accountEmail?: string;
  resolvedMime: string;
  safeFilename: string;
  bytes: Uint8Array;
}

function sanitizeFilenameSegment(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 48) || 'pertanyaan';
}

export async function prepareQuestionAudioGoogleDriveUploadUseCase(
  input: Omit<UploadQuestionAudioToGoogleDriveInput, 'onProgress'>,
): Promise<Result<PreparedQuestionAudioUpload, AppError>> {
  if (input.bytes.byteLength === 0) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'File audio tidak boleh kosong.', 400));
  }
  if (input.bytes.byteLength > QUESTION_AUDIO_CONFIG.MAX_BYTES) {
    return err(
      appError(
        ERROR_CODES.TOO_LARGE,
        'Ukuran file audio melebihi batas maksimal 4 MB.',
        413,
      ),
    );
  }

  const detectedMime = detectAudioMimeFromBytes(input.bytes);
  if (!detectedMime) {
    return err(
      appError(
        ERROR_CODES.BAD_MIME,
        'Format file biner bukan audio yang didukung (MP3, WAV, M4A, OGG, WebM, atau FLAC).',
        415,
      ),
    );
  }

  const declaredCanonical = input.declaredMimeType.trim()
    ? canonicalizeAudioMime(input.declaredMimeType)
    : detectedMime;
  if (
    !QUESTION_AUDIO_CONFIG.GDRIVE_ALLOWED_MIMES.includes(
      detectedMime as (typeof QUESTION_AUDIO_CONFIG.GDRIVE_ALLOWED_MIMES)[number],
    ) ||
    (input.declaredMimeType.trim() &&
      !QUESTION_AUDIO_CONFIG.GDRIVE_ALLOWED_MIMES.includes(
        declaredCanonical as (typeof QUESTION_AUDIO_CONFIG.GDRIVE_ALLOWED_MIMES)[number],
      ))
  ) {
    return err(
      appError(
        ERROR_CODES.BAD_MIME,
        `Tipe audio ${declaredCanonical} tidak didukung.`,
        415,
      ),
    );
  }

  let effectiveTenantId: string | undefined = input.tenantId;
  if (input.interviewId) {
    const scopeTenant = input.isMasterAdmin ? undefined : input.tenantId;
    const interview = await getInterviewByIdForAdmin(scopeTenant, input.interviewId);
    if (!interview) {
      return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
    }
    effectiveTenantId = interview.tenantId;
  } else if (input.isMasterAdmin && input.destinationId) {
    effectiveTenantId = undefined;
  }

  const driveDestinations = await listDecryptedGoogleDriveDestinations(
    effectiveTenantId,
    input.destinationId,
  );

  if (driveDestinations.length === 0) {
    if (input.destinationId) {
      return err(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          'Konektor Google Drive yang dipilih tidak ditemukan atau tidak aktif.',
          404,
          { reason: 'gdrive_not_connected' },
        ),
      );
    }
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Google Drive belum terhubung. Hubungkan Google Drive terlebih dahulu.',
        400,
        { reason: 'gdrive_not_connected' },
      ),
    );
  }

  const target = driveDestinations[0]!;
  if (target.config.platform !== 'google_drive' || !target.config.refreshToken) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Kredensial konektor Google Drive tidak valid. Hubungkan ulang Google Drive.',
        400,
        { reason: 'gdrive_reconnect_required' },
      ),
    );
  }

  const ext = extensionForMime(detectedMime);
  const baseSegment = sanitizeFilenameSegment(input.questionId);
  const safeFilename = `${baseSegment}-${Date.now()}.${ext}`;

  return ok({
    destination: target,
    refreshToken: target.config.refreshToken,
    folderId: target.config.folderId,
    folderName: target.config.folderName,
    accountEmail: target.config.accountEmail,
    resolvedMime: detectedMime,
    safeFilename,
    bytes: input.bytes,
  });
}

export async function executePreparedGoogleDriveAudioUpload(
  prepared: PreparedQuestionAudioUpload,
  onProgress?: (stage: GoogleDriveAudioUploadStage, message: string) => void,
): Promise<Result<UploadQuestionAudioToGoogleDriveResult, AppError>> {
  const transport = new GoogleDriveTransport(
    prepared.refreshToken,
    prepared.folderId,
    prepared.folderName,
  );

  try {
    const uploaded = await transport.uploadFileAndSetPublicShare({
      filename: prepared.safeFilename,
      contentType: prepared.resolvedMime,
      bytes: prepared.bytes,
      subfolderName: QUESTION_AUDIO_CONFIG.GDRIVE_AUDIO_FOLDER,
      onProgress,
    });

    return ok({
      ...uploaded,
      destinationId: prepared.destination.id,
      destinationName: prepared.destination.name,
      accountEmail: prepared.accountEmail,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal mengunggah audio ke Google Drive.';
    const needsReconnect = /kadaluarsa|invalid_grant|Hubungkan ulang Google/i.test(message);
    return err(
      appError(
        ERROR_CODES.ARCHIVE_DELIVERY_FAILED,
        message,
        needsReconnect ? 401 : 502,
        needsReconnect ? { reason: 'gdrive_reconnect_required' } : undefined,
      ),
    );
  }
}
