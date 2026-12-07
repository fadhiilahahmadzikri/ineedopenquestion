import 'server-only';
import {
  buildGoogleDriveDirectDownloadUrl,
  extractGoogleDriveFileId,
  inferAudioContentType,
  resolveBackendQuestionAudioSrc,
  validateQuestionAudioUrl,
  type InterviewDefinition,
} from '@/entities/interview';
import { getPublishedInterviewBySlug } from '@/entities/interview/server';
import { readSessionCookieForSlug } from '@/entities/session/server';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { proxyRangeAudioStream } from '@/shared/lib/http';
import { err, type Result } from '@/shared/lib/result';
import { assertSafeExternalUrl } from '@/shared/lib/url/index.server';

export function resolveQuestionAudioMap(
  slug: string,
  definition: InterviewDefinition,
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const q of definition.questions) {
    if (q.type === 'end' || !q.promptAudioUrl) continue;
    const src = resolveBackendQuestionAudioSrc(slug, q.id, q.promptAudioUrl);
    if (src) {
      map[q.id] = src;
    }
  }
  return map;
}

async function fetchAndStreamExternalAudio(
  upstreamUrl: string,
  rangeHeader: string | null,
  cacheControl: string,
): Promise<Result<Response, AppError>> {
  return proxyRangeAudioStream(upstreamUrl, {
    rangeHeader,
    cacheControl,
    maxBytes: QUESTION_AUDIO_CONFIG.MAX_BYTES,
    fetchTimeoutMs: QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS,
    resolveContentType: inferAudioContentType,
    unaccessibleMessage:
      'File audio tidak dapat diakses publik. Pastikan tautan berbagi terbuka untuk umum.',
    rejectHtmlMessage:
      'File Google Drive belum disetel publik ("Siapa saja yang memiliki link") atau memerlukan konfirmasi pratinjau manual.',
    tooLargeMessage: 'Ukuran file audio pertanyaan melebihi batas streaming 4 MB.',
  });
}

export async function streamPublicQuestionAudioUseCase(
  slug: string,
  questionId: string,
  rangeHeader: string | null,
): Promise<Result<Response, AppError>> {
  let definition: InterviewDefinition | null = null;
  const published = await getPublishedInterviewBySlug(slug);
  if (published) {
    definition = published.definition;
  } else {
    const session = await readSessionCookieForSlug(slug);
    if (session && !session.expired) {
      definition = session.definition;
    }
  }

  if (!definition) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Interview not found.', 404));
  }

  const question = definition.questions.find((q) => q.id === questionId);
  if (!question || question.type === 'end' || !question.promptAudioUrl) {
    return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Question audio not configured.', 404));
  }

  const driveId = extractGoogleDriveFileId(question.promptAudioUrl);
  if (!driveId) {
    return err(
      appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Question audio is not a Google Drive file.', 404),
    );
  }

  return fetchAndStreamExternalAudio(
    buildGoogleDriveDirectDownloadUrl(driveId),
    rangeHeader,
    QUESTION_AUDIO_CONFIG.CACHE_CONTROL,
  );
}

export async function streamAdminAudioPreviewUseCase(
  rawUrl: string,
  rangeHeader: string | null,
): Promise<Result<Response, AppError>> {
  const validRes = validateQuestionAudioUrl(rawUrl);
  if (!validRes.ok) return validRes;

  const safeUrlRes = await assertSafeExternalUrl(validRes.value);
  if (!safeUrlRes.ok) return safeUrlRes;

  const driveId = extractGoogleDriveFileId(validRes.value);
  const upstreamUrl = driveId
    ? buildGoogleDriveDirectDownloadUrl(driveId)
    : safeUrlRes.value.toString();

  return fetchAndStreamExternalAudio(upstreamUrl, rangeHeader, 'private, no-store');
}
