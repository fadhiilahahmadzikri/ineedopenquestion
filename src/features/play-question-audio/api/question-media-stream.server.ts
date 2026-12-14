import 'server-only';
import {
  buildGoogleDriveDirectDownloadUrl,
  extractGoogleDriveFileId,
  inferVideoMediaContentType,
  validateQuestionMediaUrl,
} from '@/entities/interview';
import { resolveRespondentInterviewAccess } from '@/entities/interview-share/server';
import { QUESTION_AUDIO_CONFIG, QUESTION_MEDIA_STREAM_LIMITS } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { proxyRangeAudioStream } from '@/shared/lib/http';
import { err, ok, type Result } from '@/shared/lib/result';
import { assertSafeExternalUrl } from '@/shared/lib/url/index.server';

const MEDIA_FETCH_MESSAGES = {
  unaccessibleMessage:
    'Media pertanyaan tidak dapat diakses publik. Pastikan tautan berbagi terbuka untuk umum.',
  rejectHtmlMessage:
    'File Google Drive belum disetel publik atau melebihi batas pratinjau langsung (>100 MB).',
  tooLargeMessage: 'Ukuran media melebihi batas streaming langsung 150 MB.',
} as const;

async function resolveExternalMediaUpstreamUrl(rawUrl: string): Promise<Result<string, AppError>> {
  const validRes = validateQuestionMediaUrl(rawUrl);
  if (!validRes.ok) return validRes;

  const safeUrlRes = await assertSafeExternalUrl(validRes.value);
  if (!safeUrlRes.ok) return safeUrlRes;

  const driveId = extractGoogleDriveFileId(validRes.value);
  return ok(driveId ? buildGoogleDriveDirectDownloadUrl(driveId) : safeUrlRes.value.toString());
}

export async function streamPublicQuestionMediaUseCase(
  slug: string,
  questionId: string,
  rangeHeader: string | null,
): Promise<Result<Response, AppError>> {
  const access = await resolveRespondentInterviewAccess(slug);
  if (access.status === 'auth_required') {
    return err(appError(ERROR_CODES.UNAUTHORIZED, 'Silakan masuk terlebih dahulu.', 401));
  }
  if (access.status === 'denied') {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Interview not found.', 404));
  }

  const question = access.interview.definition.questions.find(
    (q) => q.type !== 'end' && q.id === questionId,
  );
  const mediaUrl = question && question.type !== 'end' ? question.promptMedia?.url?.trim() : '';
  if (!mediaUrl) {
    return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Question media not configured.', 404));
  }

  const resolved = await resolveExternalMediaUpstreamUrl(mediaUrl);
  if (!resolved.ok) return resolved;

  return proxyRangeAudioStream(resolved.value, {
    rangeHeader,
    cacheControl: QUESTION_AUDIO_CONFIG.CACHE_CONTROL,
    maxBytes: QUESTION_MEDIA_STREAM_LIMITS.MAX_BYTES,
    fetchTimeoutMs: QUESTION_MEDIA_STREAM_LIMITS.FETCH_TIMEOUT_MS,
    resolveContentType: inferVideoMediaContentType,
    ...MEDIA_FETCH_MESSAGES,
  });
}

export async function streamAdminMediaPreviewUseCase(
  rawUrl: string,
  rangeHeader: string | null,
): Promise<Result<Response, AppError>> {
  const resolved = await resolveExternalMediaUpstreamUrl(rawUrl);
  if (!resolved.ok) return resolved;

  return proxyRangeAudioStream(resolved.value, {
    rangeHeader,
    cacheControl: 'private, no-store',
    maxBytes: QUESTION_MEDIA_STREAM_LIMITS.MAX_BYTES,
    fetchTimeoutMs: QUESTION_MEDIA_STREAM_LIMITS.FETCH_TIMEOUT_MS,
    resolveContentType: inferVideoMediaContentType,
    ...MEDIA_FETCH_MESSAGES,
  });
}
