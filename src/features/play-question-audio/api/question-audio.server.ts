import 'server-only';
import {
  buildGoogleDriveDirectDownloadUrl,
  extractGoogleDriveFileId,
  inferAudioContentType,
  resolveBackendQuestionAudioSrc,
  validateQuestionAudioUrl,
  type InterviewDefinition,
} from '@/entities/interview';
import { getPublishedInterviewBySlug, saveQuestionAudioSrt } from '@/entities/interview/server';
import { readSessionCookieForSlug } from '@/entities/session/server';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { fetchExternalAudioBuffer, proxyRangeAudioStream } from '@/shared/lib/http';
import { err, ok, type Result } from '@/shared/lib/result';
import { generateSrtFromAudioService } from '@/shared/lib/stt/index.server';
import { assertSafeExternalUrl } from '@/shared/lib/url/index.server';

const AUDIO_FETCH_MESSAGES = {
  unaccessibleMessage:
    'File audio tidak dapat diakses publik. Pastikan tautan berbagi terbuka untuk umum.',
  rejectHtmlMessage:
    'File Google Drive belum disetel publik ("Siapa saja yang memiliki link") atau memerlukan konfirmasi pratinjau manual.',
  tooLargeMessage: 'Ukuran file audio pertanyaan melebihi batas streaming 4 MB.',
} as const;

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
    ...AUDIO_FETCH_MESSAGES,
  });
}

async function resolveExternalAudioUpstreamUrl(
  rawUrl: string,
): Promise<Result<string, AppError>> {
  const validRes = validateQuestionAudioUrl(rawUrl);
  if (!validRes.ok) return validRes;

  const safeUrlRes = await assertSafeExternalUrl(validRes.value);
  if (!safeUrlRes.ok) return safeUrlRes;

  const driveId = extractGoogleDriveFileId(validRes.value);
  return ok(driveId ? buildGoogleDriveDirectDownloadUrl(driveId) : safeUrlRes.value.toString());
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
  const resolved = await resolveExternalAudioUpstreamUrl(rawUrl);
  if (!resolved.ok) return resolved;

  return fetchAndStreamExternalAudio(resolved.value, rangeHeader, 'private, no-store');
}

export interface GenerateQuestionAudioSrtInput {
  promptAudioUrl: string;
  locale?: 'id-ID' | 'en-US';
  promptHint?: string;
  interviewId?: string;
  questionId?: string;
}

export interface GenerateQuestionAudioSrtOutput {
  srt: string;
  cueCount: number;
  durationSec: number | null;
  savedToDb: boolean;
}

export async function generateQuestionAudioSrtUseCase(
  input: GenerateQuestionAudioSrtInput,
): Promise<Result<GenerateQuestionAudioSrtOutput, AppError>> {
  const resolved = await resolveExternalAudioUpstreamUrl(input.promptAudioUrl);
  if (!resolved.ok) return resolved;

  const fetched = await fetchExternalAudioBuffer(resolved.value, {
    maxBytes: QUESTION_AUDIO_CONFIG.MAX_BYTES,
    fetchTimeoutMs: QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS,
    resolveContentType: inferAudioContentType,
    ...AUDIO_FETCH_MESSAGES,
  });
  if (!fetched.ok) return fetched;

  const srtResult = await generateSrtFromAudioService({
    audio: fetched.value.buffer,
    mime: fetched.value.mime,
    locale: input.locale ?? 'id-ID',
    filename: input.questionId ? `${input.questionId}.webm` : 'question-audio.webm',
    promptHint: input.promptHint,
  });
  if (!srtResult.ok) return srtResult;

  let savedToDb = false;
  if (input.interviewId && input.questionId) {
    const saveRes = await saveQuestionAudioSrt(
      input.interviewId,
      input.questionId,
      srtResult.value.srt,
    );
    if (!saveRes.ok) return saveRes;
    savedToDb = saveRes.value.saved;
  }

  return ok({
    srt: srtResult.value.srt,
    cueCount: srtResult.value.cueCount,
    durationSec: srtResult.value.durationSec,
    savedToDb,
  });
}
