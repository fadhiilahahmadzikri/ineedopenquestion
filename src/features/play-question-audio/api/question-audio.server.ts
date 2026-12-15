import 'server-only';
import { createHash } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import {
  buildGoogleDriveDirectDownloadUrl,
  extractGoogleDriveFileId,
  inferAudioContentType,
  makePostMediaAudioId,
  resolveBackendQuestionAudioSrc,
  resolveInterviewMediaNode,
  validateQuestionAudioUrl,
  type InterviewDefinition,
} from '@/entities/interview';
import { getInterviewAccessTargetById, saveQuestionAudioSrt } from '@/entities/interview/server';
import { resolveRespondentInterviewAccess } from '@/entities/interview-share/server';
import {
  GROQ_PIPELINE_CONFIG,
  OPENING_GREETING_ID,
  QUESTION_AUDIO_CONFIG,
  type PromptAudioSrtMeta,
} from '@/shared/config';
import { getDb, groqTranscriptionCache } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { fetchExternalAudioBuffer, proxyRangeAudioStream } from '@/shared/lib/http';
import { err, ok, type Result } from '@/shared/lib/result';
import type { CanonicalTranscriptIr, TimedSrtWord } from '@/shared/lib/stt';
import { generateSrtFromAudioService } from '@/shared/lib/stt/index.server';
import { assertSafeExternalUrl } from '@/shared/lib/url/index.server';

import {
  buildCachedAudioRangeResponse,
  getCachedPublicInterviewAudioDefinition,
  getOrFetchCachedDriveAudio,
  setCachedPublicInterviewAudioDefinition,
} from './question-audio-cache.server';

export const AUDIO_FETCH_MESSAGES = {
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
  if (definition.settings.opening?.enabled && definition.settings.opening.promptAudioUrl) {
    const openingSrc = resolveBackendQuestionAudioSrc(
      slug,
      OPENING_GREETING_ID,
      definition.settings.opening.promptAudioUrl,
    );
    if (openingSrc) {
      map[OPENING_GREETING_ID] = openingSrc;
    }
  }
  for (const q of definition.questions) {
    if (q.promptAudioUrl) {
      const src = resolveBackendQuestionAudioSrc(slug, q.id, q.promptAudioUrl);
      if (src) {
        map[q.id] = src;
      }
    }
    if (q.type !== 'end' && q.promptMedia?.postMediaAudioUrl) {
      const postMediaNodeId = makePostMediaAudioId(q.id);
      const postSrc = resolveBackendQuestionAudioSrc(
        slug,
        postMediaNodeId,
        q.promptMedia.postMediaAudioUrl,
      );
      if (postSrc) {
        map[postMediaNodeId] = postSrc;
      }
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

export async function resolveExternalAudioUpstreamUrl(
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
  let definition = getCachedPublicInterviewAudioDefinition(slug);
  let isPublic = Boolean(definition);

  if (!definition) {
    const access = await resolveRespondentInterviewAccess(slug);
    if (access.status === 'auth_required') {
      return err(appError(ERROR_CODES.UNAUTHORIZED, 'Silakan masuk terlebih dahulu.', 401));
    }
    if (access.status === 'denied') {
      return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Interview not found.', 404));
    }

    definition = access.interview.definition;
    isPublic = access.status === 'public';
    if (isPublic) {
      setCachedPublicInterviewAudioDefinition(slug, definition);
    }
  }

  const mediaNode = resolveInterviewMediaNode(definition, questionId);
  if (!mediaNode || !mediaNode.promptAudioUrl) {
    return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Question audio not configured.', 404));
  }

  const driveId = extractGoogleDriveFileId(mediaNode.promptAudioUrl);
  if (!driveId) {
    return err(
      appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Question audio is not a Google Drive file.', 404),
    );
  }

  const entryRes = await getOrFetchCachedDriveAudio(driveId, AUDIO_FETCH_MESSAGES);
  if (!entryRes.ok) return entryRes;

  return ok(
    buildCachedAudioRangeResponse(
      entryRes.value,
      rangeHeader,
      isPublic
        ? QUESTION_AUDIO_CONFIG.CACHE_CONTROL
        : QUESTION_AUDIO_CONFIG.PRIVATE_CACHE_CONTROL,
    ),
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
  cacheKey?: string;
  cacheHit?: boolean;
  model?: string;
  seamWarnings?: string[];
  sourceUrl?: string;
  audioSha256?: string;
  srtMeta?: PromptAudioSrtMeta;
}

export async function generateQuestionAudioSrtUseCase(
  input: GenerateQuestionAudioSrtInput,
  tenantId?: string,
  options?: { actorTenantId?: string },
): Promise<Result<GenerateQuestionAudioSrtOutput, AppError>> {
  let effectiveGroqTenantId = tenantId;
  if (!effectiveGroqTenantId && input.interviewId) {
    const target = await getInterviewAccessTargetById(undefined, input.interviewId);
    if (!target) {
      return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
    }
    effectiveGroqTenantId = target.tenantId;
  }
  if (!effectiveGroqTenantId) {
    effectiveGroqTenantId = options?.actorTenantId;
  }

  const sourceUrl = input.promptAudioUrl.trim();
  const resolved = await resolveExternalAudioUpstreamUrl(sourceUrl);
  if (!resolved.ok) return resolved;

  const fetched = await fetchExternalAudioBuffer(resolved.value, {
    maxBytes: GROQ_PIPELINE_CONFIG.SOURCE_MAX_BYTES,
    fetchTimeoutMs: QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS,
    resolveContentType: inferAudioContentType,
    ...AUDIO_FETCH_MESSAGES,
    tooLargeMessage: 'Ukuran file audio melebihi batas analisis 24 MB.',
  });
  if (!fetched.ok) return fetched;

  const audioSha256 = createHash('sha256').update(Buffer.from(fetched.value.buffer)).digest('hex');
  const srtMeta: PromptAudioSrtMeta = {
    etag: fetched.value.etag,
    lastModified: fetched.value.lastModified,
    contentLength: fetched.value.contentLength,
    checkedAt: new Date().toISOString(),
  };

  const srtResult = await generateSrtFromAudioService({
    tenantId: effectiveGroqTenantId,
    audio: fetched.value.buffer,
    mime: fetched.value.mime,
    locale: input.locale ?? 'id-ID',
    filename: input.questionId ? `${input.questionId}.webm` : 'question-audio.webm',
    promptHint: input.promptHint,
    preset: 'mascot_bubble',
  });
  if (!srtResult.ok) return srtResult;

  let savedToDb = false;
  if (input.interviewId && input.questionId) {
    const saveRes = await saveQuestionAudioSrt(
      tenantId,
      input.interviewId,
      input.questionId,
      srtResult.value.srt,
      srtResult.value.cacheKey,
      {
        sourceUrl,
        audioSha256,
        meta: srtMeta,
      },
    );
    if (!saveRes.ok) return saveRes;
    savedToDb = saveRes.value.saved;
  }

  return ok({
    srt: srtResult.value.srt,
    cueCount: srtResult.value.cueCount,
    durationSec: srtResult.value.durationSec,
    savedToDb,
    cacheKey: srtResult.value.cacheKey,
    cacheHit: srtResult.value.cacheHit,
    model: srtResult.value.model,
    seamWarnings: srtResult.value.seamWarnings,
    sourceUrl,
    audioSha256,
    srtMeta,
  });
}

export async function resolveQuestionAudioWordsMap(
  definition: InterviewDefinition,
): Promise<Record<string, TimedSrtWord[]>> {
  const questionCacheKeys = [
    ...(definition.settings.opening?.enabled && definition.settings.opening.promptAudioCacheKey
      ? [
          {
            questionId: OPENING_GREETING_ID,
            cacheKey: definition.settings.opening.promptAudioCacheKey,
          },
        ]
      : []),
    ...definition.questions
      .filter((q) => Boolean(q.promptAudioCacheKey))
      .map((q) => ({ questionId: q.id, cacheKey: q.promptAudioCacheKey! })),
    ...definition.questions.flatMap((q) =>
      q.type !== 'end' && q.promptMedia?.postMediaAudioCacheKey
        ? [
            {
              questionId: makePostMediaAudioId(q.id),
              cacheKey: q.promptMedia.postMediaAudioCacheKey,
            },
          ]
        : [],
    ),
  ];

  if (questionCacheKeys.length === 0) return {};

  const uniqueKeys = Array.from(new Set(questionCacheKeys.map((x) => x.cacheKey)));
  const db = getDb();
  const rows = await db
    .select({
      cacheKey: groqTranscriptionCache.cacheKey,
      irJson: groqTranscriptionCache.irJson,
    })
    .from(groqTranscriptionCache)
    .where(inArray(groqTranscriptionCache.cacheKey, uniqueKeys));

  const wordsByKey = new Map<string, TimedSrtWord[]>();
  for (const row of rows) {
    const ir = row.irJson as unknown as CanonicalTranscriptIr | null;
    if (ir && Array.isArray(ir.words)) {
      wordsByKey.set(
        row.cacheKey,
        ir.words.map((w) => ({
          text: w.text,
          startSec: Number((w.startMs / 1000).toFixed(3)),
          endSec: Number((w.endMs / 1000).toFixed(3)),
        })),
      );
    }
  }

  const out: Record<string, TimedSrtWord[]> = {};
  for (const item of questionCacheKeys) {
    const words = wordsByKey.get(item.cacheKey);
    if (words && words.length > 0) {
      out[item.questionId] = words;
    }
  }
  return out;
}
