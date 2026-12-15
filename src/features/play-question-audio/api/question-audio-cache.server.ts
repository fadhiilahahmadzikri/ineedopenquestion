import 'server-only';
import {
  buildGoogleDriveDirectDownloadUrl,
  inferAudioContentType,
  type InterviewDefinition,
} from '@/entities/interview';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import type { AppError } from '@/shared/lib/errors';
import { fetchExternalAudioBuffer } from '@/shared/lib/http';
import { err, ok, type Result } from '@/shared/lib/result';

export interface CachedAudioEntry {
  bytes: Uint8Array;
  contentType: string;
  etag: string | null;
  cachedAt: number;
}

interface CachedPublicMetaEntry {
  definition: InterviewDefinition;
  cachedAt: number;
}

const audioByteCache = new Map<string, CachedAudioEntry>();
const inflightAudioFetches = new Map<string, Promise<Result<CachedAudioEntry, AppError>>>();
const publicAudioMetaCache = new Map<string, CachedPublicMetaEntry>();
let totalCachedAudioBytes = 0;

function evictAudioEntry(fileId: string): void {
  const existing = audioByteCache.get(fileId);
  if (!existing) return;
  audioByteCache.delete(fileId);
  totalCachedAudioBytes = Math.max(0, totalCachedAudioBytes - existing.bytes.byteLength);
}

function getValidCachedAudioEntry(fileId: string, nowMs: number): CachedAudioEntry | null {
  const entry = audioByteCache.get(fileId);
  if (!entry) return null;
  if (nowMs - entry.cachedAt > QUESTION_AUDIO_CONFIG.SERVER_BYTE_CACHE_TTL_MS) {
    evictAudioEntry(fileId);
    return null;
  }
  audioByteCache.delete(fileId);
  audioByteCache.set(fileId, entry);
  return entry;
}

function storeCachedAudioEntry(fileId: string, entry: CachedAudioEntry): void {
  evictAudioEntry(fileId);
  const size = entry.bytes.byteLength;
  if (size > QUESTION_AUDIO_CONFIG.SERVER_BYTE_CACHE_MAX_BYTES) return;

  while (
    audioByteCache.size > 0 &&
    totalCachedAudioBytes + size > QUESTION_AUDIO_CONFIG.SERVER_BYTE_CACHE_MAX_BYTES
  ) {
    const oldestKey = audioByteCache.keys().next().value;
    if (!oldestKey) break;
    evictAudioEntry(oldestKey);
  }

  audioByteCache.set(fileId, entry);
  totalCachedAudioBytes += size;
}

function isTransientAudioFetchError(error: AppError): boolean {
  return error.status === 429 || error.status >= 500;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function fetchDriveAudioWithRetry(
  fileId: string,
  messages: {
    unaccessibleMessage: string;
    rejectHtmlMessage: string;
    tooLargeMessage: string;
  },
): Promise<Result<CachedAudioEntry, AppError>> {
  const upstreamUrl = buildGoogleDriveDirectDownloadUrl(fileId);
  let lastError: AppError | null = null;

  for (let attempt = 0; attempt <= QUESTION_AUDIO_CONFIG.UPSTREAM_RETRY_COUNT; attempt += 1) {
    if (attempt > 0) {
      await sleepMs(QUESTION_AUDIO_CONFIG.UPSTREAM_RETRY_BASE_MS * attempt);
    }

    const res = await fetchExternalAudioBuffer(upstreamUrl, {
      maxBytes: QUESTION_AUDIO_CONFIG.MAX_BYTES,
      fetchTimeoutMs: QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS,
      resolveContentType: inferAudioContentType,
      ...messages,
    });

    if (res.ok) {
      return ok({
        bytes: new Uint8Array(res.value.buffer),
        contentType: res.value.mime,
        etag: res.value.etag,
        cachedAt: Date.now(),
      });
    }

    lastError = res.error;
    if (!isTransientAudioFetchError(res.error)) {
      return res;
    }
  }

  return err(lastError!);
}

/**
 * Coalesces concurrent fetches for the same Google Drive audio `fileId` across incoming requests
 * and retains validated audio bytes in a size-bounded LRU cache for instant `200`/`206` slicing.
 */
export async function getOrFetchCachedDriveAudio(
  fileId: string,
  messages: {
    unaccessibleMessage: string;
    rejectHtmlMessage: string;
    tooLargeMessage: string;
  },
): Promise<Result<CachedAudioEntry, AppError>> {
  const cached = getValidCachedAudioEntry(fileId, Date.now());
  if (cached) return ok(cached);

  const existingInflight = inflightAudioFetches.get(fileId);
  if (existingInflight) {
    return existingInflight;
  }

  const fetchPromise = fetchDriveAudioWithRetry(fileId, messages)
    .then((res) => {
      if (res.ok) {
        storeCachedAudioEntry(fileId, res.value);
      }
      return res;
    })
    .finally(() => {
      if (inflightAudioFetches.get(fileId) === fetchPromise) {
        inflightAudioFetches.delete(fileId);
      }
    });

  inflightAudioFetches.set(fileId, fetchPromise);
  return fetchPromise;
}

function parseSingleByteRange(
  rangeHeader: string,
  totalLength: number,
): { start: number; end: number } | 'unsatisfiable' | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;

  if (totalLength <= 0) return 'unsatisfiable';

  if (!rawStart && rawEnd) {
    const suffixLen = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) return 'unsatisfiable';
    const start = Math.max(0, totalLength - suffixLen);
    return { start, end: totalLength - 1 };
  }

  const start = Number.parseInt(rawStart!, 10);
  if (!Number.isFinite(start) || start < 0 || start >= totalLength) {
    return 'unsatisfiable';
  }

  const parsedEnd = rawEnd ? Number.parseInt(rawEnd, 10) : totalLength - 1;
  if (!Number.isFinite(parsedEnd) || parsedEnd < start) {
    return 'unsatisfiable';
  }

  return { start, end: Math.min(totalLength - 1, parsedEnd) };
}

export function buildCachedAudioRangeResponse(
  entry: CachedAudioEntry,
  rangeHeader: string | null,
  cacheControl: string,
): Response {
  const totalLength = entry.bytes.byteLength;
  const headers = new Headers({
    'Content-Type': entry.contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControl,
  });
  if (entry.etag) {
    headers.set('ETag', entry.etag);
  }

  if (rangeHeader) {
    const parsed = parseSingleByteRange(rangeHeader, totalLength);
    if (parsed === 'unsatisfiable') {
      headers.set('Content-Range', `bytes */${totalLength}`);
      return new Response(null, { status: 416, headers });
    }
    if (parsed) {
      const slice = entry.bytes.slice(parsed.start, parsed.end + 1);
      headers.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${totalLength}`);
      headers.set('Content-Length', String(slice.byteLength));
      return new Response(slice, { status: 206, headers });
    }
  }

  const body = entry.bytes.slice();
  headers.set('Content-Length', String(body.byteLength));
  return new Response(body, { status: 200, headers });
}

export function getCachedPublicInterviewAudioDefinition(slug: string): InterviewDefinition | null {
  const hit = publicAudioMetaCache.get(slug);
  if (!hit) return null;
  if (Date.now() - hit.cachedAt > QUESTION_AUDIO_CONFIG.PUBLIC_META_CACHE_TTL_MS) {
    publicAudioMetaCache.delete(slug);
    return null;
  }
  return hit.definition;
}

export function setCachedPublicInterviewAudioDefinition(
  slug: string,
  definition: InterviewDefinition,
): void {
  if (publicAudioMetaCache.size >= 100) {
    const oldest = publicAudioMetaCache.keys().next().value;
    if (oldest) publicAudioMetaCache.delete(oldest);
  }
  publicAudioMetaCache.set(slug, { definition, cachedAt: Date.now() });
}

export function clearQuestionAudioServerCaches(): void {
  audioByteCache.clear();
  inflightAudioFetches.clear();
  publicAudioMetaCache.clear();
  totalCachedAudioBytes = 0;
}
