import 'server-only';
import {
  clearAnswerAudioReferencesByPaths,
  listProviderAnswerAudioRefs,
  renameAnswerAudioPathForProvider,
  syncAnswerAudioMetadataByPath,
} from '@/entities/answer/server';
import {
  clearSessionSelfieReferencesByPaths,
  listProviderSessionSelfieRefs,
  renameSessionSelfiePathForProvider,
  syncSessionSelfieMetadataByPath,
} from '@/entities/session/server';
import {
  extensionForImageMime,
  type SignedUploadInstruction,
  type StorageMediaKind,
  type StorageProviderId,
} from '@/shared/api';
import {
  getStorageDriverById,
  probeImageBinary,
} from '@/shared/api/server';
import {
  ALLOWED_AUDIO_BASE_MIMES,
  ALLOWED_IMAGE_MIMES,
  API_ROUTES,
  AUDIO_MAX_BYTES,
  AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS,
  QUESTION_AUDIO_CONFIG,
  SELFIE_MAX_BYTES,
} from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { proxyRangeAudioStream } from '@/shared/lib/http';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import { baseMime, extensionForMime } from '@/shared/lib/voice';
import {
  isValidSafeReadKey,
  normalizeTargetObjectKey,
  type CreateAdminObjectUploadInput,
  type DriverObjectItem,
  type DriverObjectsListResponse,
  type PurgeDriverObjectsInput,
  type PurgeDriverObjectsResult,
  type UpdateAdminObjectInput,
  type UpdateDriverObjectResult,
} from './contracts';

function inferMimeFromKey(kind: StorageMediaKind, key: string): string {
  const ext = key.split('.').pop()?.toLowerCase() ?? '';
  if (kind === 'image') {
    if (ext === 'png') return 'image/png';
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    return 'image/webp';
  }
  switch (ext) {
    case 'mp4':
      return 'audio/mp4';
    case 'm4a':
      return 'audio/x-m4a';
    case 'mp3':
      return 'audio/mpeg';
    case 'ogg':
      return 'audio/ogg';
    case 'wav':
      return 'audio/wav';
    default:
      return 'audio/webm';
  }
}

function slugifyFilenameBase(filename: string): string {
  const dotIdx = filename.lastIndexOf('.');
  const rawBase = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
  const slug = rawBase
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || 'file';
}

export async function listStorageDriverObjectsUseCase(
  provider: StorageProviderId,
): Promise<Result<DriverObjectsListResponse, AppError>> {
  const driverRes = getStorageDriverById(provider);
  if (!driverRes.ok) return driverRes;

  const driver = driverRes.value;
  const [audioRes, imageRes, answerRefs, selfieRefs] = await Promise.all([
    driver.listObjects({ kind: 'audio' }),
    driver.listObjects({ kind: 'image' }),
    listProviderAnswerAudioRefs(provider),
    listProviderSessionSelfieRefs(provider),
  ]);

  if (!audioRes.ok && !imageRes.ok) {
    return audioRes;
  }

  const audioRefMap = new Map(answerRefs.map((ref) => [ref.audioPath, ref]));
  const selfieRefMap = new Map(selfieRefs.map((ref) => [ref.selfiePath, ref]));

  const items: DriverObjectItem[] = [];

  if (audioRes.ok) {
    for (const obj of audioRes.value) {
      const ref = audioRefMap.get(obj.key);
      items.push({
        provider,
        kind: 'audio',
        key: obj.key,
        sizeBytes: obj.sizeBytes,
        lastModifiedAt: new Date(obj.lastModifiedMs).toISOString(),
        previewUrl: API_ROUTES.ADMIN_STORAGE_OBJECT_CONTENT(provider, 'audio', obj.key),
        downloadUrl: API_ROUTES.ADMIN_STORAGE_OBJECT_CONTENT(provider, 'audio', obj.key, true),
        dbRef: ref
          ? {
              entity: 'answer',
              id: ref.answerId,
              sessionId: ref.sessionId,
              sessionStatus: ref.sessionStatus,
              interviewId: ref.interviewId,
              interviewTitle: ref.interviewTitle,
              archivedAt: ref.audioArchivedAt ? ref.audioArchivedAt.toISOString() : null,
            }
          : null,
      });
    }
  }

  if (imageRes.ok) {
    for (const obj of imageRes.value) {
      const ref = selfieRefMap.get(obj.key);
      items.push({
        provider,
        kind: 'image',
        key: obj.key,
        sizeBytes: obj.sizeBytes,
        lastModifiedAt: new Date(obj.lastModifiedMs).toISOString(),
        previewUrl: API_ROUTES.ADMIN_STORAGE_OBJECT_CONTENT(provider, 'image', obj.key),
        downloadUrl: API_ROUTES.ADMIN_STORAGE_OBJECT_CONTENT(provider, 'image', obj.key, true),
        dbRef: ref
          ? {
              entity: 'session',
              id: ref.sessionId,
              sessionId: ref.sessionId,
              sessionStatus: ref.sessionStatus,
              interviewId: ref.interviewId,
              interviewTitle: ref.interviewTitle,
              archivedAt: null,
            }
          : null,
      });
    }
  }

  items.sort((a, b) => Date.parse(b.lastModifiedAt) - Date.parse(a.lastModifiedAt));

  return ok({
    provider,
    items,
    bucketErrors: {
      audio: audioRes.ok ? null : audioRes.error.message,
      image: imageRes.ok ? null : imageRes.error.message,
    },
  });
}

export async function streamStorageDriverObjectUseCase(input: {
  provider: StorageProviderId;
  kind: StorageMediaKind;
  key: string;
  rangeHeader: string | null;
  download?: boolean;
}): Promise<Result<Response, AppError>> {
  if (!isValidSafeReadKey(input.key)) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Path objek tidak valid.', 400));
  }

  const driverRes = getStorageDriverById(input.provider);
  if (!driverRes.ok) return driverRes;
  const driver = driverRes.value;
  const filename = input.key.split('/').pop() || `media-${input.kind}`;

  if (input.kind === 'audio') {
    const signedUrlRes = await driver.createSignedReadUrl({
      kind: 'audio',
      key: input.key,
      expiresInSeconds: AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS,
    });
    if (!signedUrlRes.ok) return signedUrlRes;
    if (!signedUrlRes.value) {
      return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'File audio tidak ditemukan di bucket.', 404));
    }

    const fallbackMime = inferMimeFromKey('audio', input.key);
    return proxyRangeAudioStream(signedUrlRes.value, {
      rangeHeader: input.rangeHeader,
      cacheControl: 'private, no-store',
      maxBytes: AUDIO_MAX_BYTES,
      fetchTimeoutMs: QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS,
      resolveContentType: (upstreamType) => {
        if (upstreamType && upstreamType !== 'application/octet-stream') {
          return upstreamType;
        }
        return fallbackMime;
      },
      ...(input.download
        ? { contentDisposition: `attachment; filename="${filename.replace(/"/g, '_')}"` }
        : {}),
    });
  }

  const [headRes, downloadRes] = await Promise.all([
    driver.headObject({ kind: 'image', key: input.key }),
    driver.download({ kind: 'image', key: input.key }),
  ]);
  if (!downloadRes.ok) return downloadRes;
  if (!downloadRes.value) {
    return err(appError(ERROR_CODES.SELFIE_NOT_FOUND, 'File gambar tidak ditemukan di bucket.', 404));
  }

  const resolvedMime =
    headRes.ok &&
    headRes.value?.contentType &&
    headRes.value.contentType !== 'application/octet-stream'
      ? headRes.value.contentType
      : inferMimeFromKey('image', input.key);
  const bytes = new Uint8Array(downloadRes.value);
  const headers = new Headers({
    'Content-Type': resolvedMime,
    'Content-Length': String(bytes.byteLength),
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (input.download) {
    headers.set('Content-Disposition', `attachment; filename="${filename.replace(/"/g, '_')}"`);
  }

  return ok(new Response(bytes, { status: 200, headers }));
}

export async function createAdminObjectUploadUseCase(
  input: CreateAdminObjectUploadInput,
): Promise<Result<SignedUploadInstruction, AppError>> {
  const driverRes = getStorageDriverById(input.provider);
  if (!driverRes.ok) return driverRes;
  const driver = driverRes.value;

  const normalizedMime = baseMime(input.mime);
  const maxBytes = input.kind === 'audio' ? AUDIO_MAX_BYTES : SELFIE_MAX_BYTES;
  if (input.sizeBytes > maxBytes) {
    return err(
      appError(
        ERROR_CODES.TOO_LARGE,
        `Ukuran file melebihi batas maksimal (${input.kind === 'audio' ? '10 MB' : '5 MB'}).`,
        413,
      ),
    );
  }

  if (input.kind === 'audio') {
    if (!ALLOWED_AUDIO_BASE_MIMES.includes(normalizedMime as (typeof ALLOWED_AUDIO_BASE_MIMES)[number])) {
      return err(appError(ERROR_CODES.BAD_MIME, `Tipe MIME audio tidak didukung: ${normalizedMime}`, 415));
    }
  } else if (!ALLOWED_IMAGE_MIMES.includes(normalizedMime as (typeof ALLOWED_IMAGE_MIMES)[number])) {
    return err(appError(ERROR_CODES.BAD_MIME, `Tipe MIME gambar tidak didukung: ${normalizedMime}`, 415));
  }

  const ext =
    input.kind === 'audio' ? extensionForMime(normalizedMime) : extensionForImageMime(normalizedMime);
  const defaultKey = `admin-manual/${Date.now()}-${slugifyFilenameBase(input.filename)}.${ext}`;
  const resolvedKey = input.targetKey ? normalizeTargetObjectKey(input.targetKey) : defaultKey;
  if (!resolvedKey) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Path objek tujuan tidak valid.', 400));
  }

  if (!input.overwrite) {
    const existingRes = await driver.headObject({ kind: input.kind, key: resolvedKey });
    if (!existingRes.ok) return existingRes;
    if (existingRes.value) {
      return err(
        appError(
          ERROR_CODES.CONFLICT,
          `File "${resolvedKey}" sudah ada di bucket. Gunakan mode edit untuk menimpa.`,
          409,
        ),
      );
    }
  }

  return driver.createSignedUpload({
    kind: input.kind,
    key: resolvedKey,
    contentType: normalizedMime,
    maxBytes,
  });
}

export async function updateAdminObjectUseCase(
  input: UpdateAdminObjectInput,
): Promise<Result<UpdateDriverObjectResult, AppError>> {
  const driverRes = getStorageDriverById(input.provider);
  if (!driverRes.ok) return driverRes;
  const driver = driverRes.value;

  if (input.action === 'rename') {
    if (input.key === input.newKey) {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, 'Path baru harus berbeda dari path lama.', 400),
      );
    }

    const [srcHead, dstHead, downloadRes] = await Promise.all([
      driver.headObject({ kind: input.kind, key: input.key }),
      driver.headObject({ kind: input.kind, key: input.newKey }),
      driver.download({ kind: input.kind, key: input.key }),
    ]);

    if (!srcHead.ok) return srcHead;
    if (!srcHead.value || !downloadRes.ok || !downloadRes.value) {
      return err(
        appError(
          input.kind === 'audio' ? ERROR_CODES.AUDIO_NOT_FOUND : ERROR_CODES.SELFIE_NOT_FOUND,
          'Objek sumber tidak ditemukan di bucket.',
          404,
        ),
      );
    }
    if (!dstHead.ok) return dstHead;
    if (dstHead.value) {
      return err(
        appError(ERROR_CODES.CONFLICT, `Path tujuan "${input.newKey}" sudah digunakan.`, 409),
      );
    }

    const contentType = srcHead.value.contentType ?? inferMimeFromKey(input.kind, input.key);
    const putRes = await driver.putObject({
      kind: input.kind,
      key: input.newKey,
      body: downloadRes.value,
      contentType,
    });
    if (!putRes.ok) return putRes;

    const verifyRes = await driver.headObject({ kind: input.kind, key: input.newKey });
    if (!verifyRes.ok || !verifyRes.value) {
      return err(
        appError(
          ERROR_CODES.STORAGE_UNAVAILABLE,
          'Objek baru belum terverifikasi setelah penyalinan. File lama dipertahankan.',
          502,
        ),
      );
    }

    const updatedDbCount =
      input.kind === 'audio'
        ? await renameAnswerAudioPathForProvider(input.provider, input.key, input.newKey)
        : await renameSessionSelfiePathForProvider(input.provider, input.key, input.newKey);

    const rmRes = await driver.removeObjects({ kind: input.kind, keys: [input.key] });
    if (!rmRes.ok) {
      serverLogger.warn('Rename copied object and updated DB, but old object cleanup failed', {
        provider: input.provider,
        oldKey: input.key,
        newKey: input.newKey,
        code: rmRes.error.code,
      });
    }

    return ok({
      provider: input.provider,
      kind: input.kind,
      key: input.newKey,
      updatedDbCount,
    });
  }

  const headRes = await driver.headObject({ kind: input.kind, key: input.key });
  if (!headRes.ok) return headRes;
  if (!headRes.value) {
    return err(
      appError(
        input.kind === 'audio' ? ERROR_CODES.AUDIO_NOT_FOUND : ERROR_CODES.SELFIE_NOT_FOUND,
        'File baru belum ditemukan di bucket setelah pengunggahan.',
        404,
      ),
    );
  }

  const normalizedMime = baseMime(input.mime);
  if (input.kind === 'audio') {
    const updatedDbCount = await syncAnswerAudioMetadataByPath(input.provider, input.key, {
      mime: normalizedMime,
      sizeBytes: headRes.value.contentLength,
    });
    return ok({
      provider: input.provider,
      kind: input.kind,
      key: input.key,
      updatedDbCount,
    });
  }

  const dlRes = await driver.download({ kind: 'image', key: input.key });
  if (!dlRes.ok) return dlRes;
  if (!dlRes.value) {
    return err(appError(ERROR_CODES.SELFIE_NOT_FOUND, 'File gambar tidak ditemukan.', 404));
  }

  const probed = probeImageBinary(dlRes.value);
  if (!probed.ok) return probed;

  const updatedDbCount = await syncSessionSelfieMetadataByPath(input.provider, input.key, {
    mime: probed.value.mime,
    sizeBytes: dlRes.value.byteLength,
    width: probed.value.width,
    height: probed.value.height,
  });

  return ok({
    provider: input.provider,
    kind: input.kind,
    key: input.key,
    updatedDbCount,
  });
}

export async function purgeStorageDriverObjectsUseCase(
  input: PurgeDriverObjectsInput,
): Promise<Result<PurgeDriverObjectsResult, AppError>> {
  const driverRes = getStorageDriverById(input.provider);
  if (!driverRes.ok) return driverRes;
  const driver = driverRes.value;

  const audioKeys = [...new Set(input.items.filter((i) => i.kind === 'audio').map((i) => i.key))];
  const imageKeys = [...new Set(input.items.filter((i) => i.kind === 'image').map((i) => i.key))];

  if (audioKeys.length > 0) {
    const rmAudio = await driver.removeObjects({ kind: 'audio', keys: audioKeys });
    if (!rmAudio.ok) return rmAudio;
  }
  if (imageKeys.length > 0) {
    const rmImage = await driver.removeObjects({ kind: 'image', keys: imageKeys });
    if (!rmImage.ok) return rmImage;
  }

  const [unlinkedAnswersCount, unlinkedSessionsCount] = await Promise.all([
    clearAnswerAudioReferencesByPaths(input.provider, audioKeys),
    clearSessionSelfieReferencesByPaths(input.provider, imageKeys),
  ]);

  serverLogger.info('Admin purged objects from storage driver', {
    provider: input.provider,
    deletedAudio: audioKeys.length,
    deletedImages: imageKeys.length,
    unlinkedAnswersCount,
    unlinkedSessionsCount,
  });

  return ok({
    provider: input.provider,
    deletedCount: audioKeys.length + imageKeys.length,
    unlinkedAnswersCount,
    unlinkedSessionsCount,
  });
}
