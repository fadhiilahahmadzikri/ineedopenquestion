'use client';

import { useEffect } from 'react';
import {
  collectUpcomingQuestionIds,
  makePostMediaAudioId,
  type InterviewDefinition,
} from '@/entities/interview';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { prewarmUpcomingPromptMedia } from './prompt-media-preloader';

interface CachedBlobEntry {
  objectUrl: string;
  sizeBytes: number;
}

const blobCache = new Map<string, CachedBlobEntry>();
const inflightFetches = new Map<string, Promise<string | null>>();
const pendingQueue: string[] = [];
const queuedSet = new Set<string>();
let activeFetchCount = 0;
let totalCachedBytes = 0;

function evictEntry(sourceUrl: string): void {
  const entry = blobCache.get(sourceUrl);
  if (!entry) return;
  blobCache.delete(sourceUrl);
  totalCachedBytes = Math.max(0, totalCachedBytes - entry.sizeBytes);
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(entry.objectUrl);
  }
}

function storeBlobEntry(sourceUrl: string, blob: Blob): string | null {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }

  evictEntry(sourceUrl);
  const size = blob.size;
  if (size <= 0 || size > QUESTION_AUDIO_CONFIG.CLIENT_BLOB_CACHE_MAX_BYTES) {
    return null;
  }

  while (
    blobCache.size > 0 &&
    (blobCache.size >= QUESTION_AUDIO_CONFIG.CLIENT_BLOB_CACHE_MAX_ENTRIES ||
      totalCachedBytes + size > QUESTION_AUDIO_CONFIG.CLIENT_BLOB_CACHE_MAX_BYTES)
  ) {
    const oldestKey = blobCache.keys().next().value;
    if (!oldestKey) break;
    evictEntry(oldestKey);
  }

  const objectUrl = URL.createObjectURL(blob);
  blobCache.set(sourceUrl, { objectUrl, sizeBytes: size });
  totalCachedBytes += size;
  return objectUrl;
}

function isPreloadableAudioUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return false;
  return trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

async function fetchAndCacheAudioBlob(sourceUrl: string): Promise<string | null> {
  if (blobCache.has(sourceUrl)) return blobCache.get(sourceUrl)!.objectUrl;
  const existing = inflightFetches.get(sourceUrl);
  if (existing) return existing;

  let task: Promise<string | null> | null = null;
  task = (async (): Promise<string | null> => {
    try {
      const res = await fetch(sourceUrl, { cache: 'force-cache' });
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
      if (contentType.includes('text/html') || contentType.includes('application/json')) {
        return null;
      }
      const blob = await res.blob();
      return storeBlobEntry(sourceUrl, blob);
    } catch {
      return null;
    } finally {
      if (inflightFetches.get(sourceUrl) === task) {
        inflightFetches.delete(sourceUrl);
      }
    }
  })();

  inflightFetches.set(sourceUrl, task);
  return task;
}

function drainPreloadQueue(): void {
  while (
    activeFetchCount < QUESTION_AUDIO_CONFIG.PRELOAD_MAX_CONCURRENCY &&
    pendingQueue.length > 0
  ) {
    const nextUrl = pendingQueue.shift()!;
    queuedSet.delete(nextUrl);
    if (blobCache.has(nextUrl) || inflightFetches.has(nextUrl)) continue;
    activeFetchCount += 1;
    void fetchAndCacheAudioBlob(nextUrl).finally(() => {
      activeFetchCount = Math.max(0, activeFetchCount - 1);
      drainPreloadQueue();
    });
  }
}

/**
 * Resolves ordered audio URLs for the current question's Beat-3 follow-up (if any) and the
 * next `PRELOAD_LOOKAHEAD_COUNT` reachable questions/branches so transitions never stall.
 */
export function resolveUpcomingPromptAudioUrls(input: {
  definition: InterviewDefinition;
  questionAudioMap: Record<string, string>;
  currentQuestionId: string;
  includeStartNode?: boolean;
}): string[] {
  const { definition, questionAudioMap, currentQuestionId, includeStartNode = false } = input;
  const upcomingIds = collectUpcomingQuestionIds(
    definition,
    currentQuestionId,
    QUESTION_AUDIO_CONFIG.PRELOAD_LOOKAHEAD_COUNT,
    includeStartNode,
  );

  const orderedIds = [
    ...(!includeStartNode ? [makePostMediaAudioId(currentQuestionId)] : []),
    ...upcomingIds.flatMap((qId) => [qId, makePostMediaAudioId(qId)]),
  ];

  const urls: string[] = [];
  const seenUrls = new Set<string>();
  for (const id of orderedIds) {
    const url = questionAudioMap[id];
    if (url && !seenUrls.has(url)) {
      seenUrls.add(url);
      urls.push(url);
    }
  }
  return urls;
}

/**
 * Optimistically pre-fetches upcoming question prompt audio URLs into an in-memory `Blob` LRU
 * so transitioning to the next question speaks instantaneously (`0ms` network delay).
 */
export function prewarmQuestionAudioUrls(urls: readonly string[]): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;

  for (const rawUrl of urls) {
    const url = rawUrl.trim();
    if (!isPreloadableAudioUrl(url)) continue;
    if (blobCache.has(url) || inflightFetches.has(url) || queuedSet.has(url)) continue;
    queuedSet.add(url);
    pendingQueue.push(url);
  }

  drainPreloadQueue();
}

export function resolveCachedAudioPlaybackSrc(sourceUrl: string): string {
  const hit = blobCache.get(sourceUrl);
  if (!hit) return sourceUrl;
  blobCache.delete(sourceUrl);
  blobCache.set(sourceUrl, hit);
  return hit.objectUrl;
}

export function invalidatePreloadedAudioUrl(sourceUrl: string): void {
  evictEntry(sourceUrl);
}

export function clearPreloadedQuestionAudio(): void {
  pendingQueue.length = 0;
  queuedSet.clear();
  for (const key of [...blobCache.keys()]) {
    evictEntry(key);
  }
  inflightFetches.clear();
  totalCachedBytes = 0;
}

export function useQuestionAudioPrewarm(input: {
  enabled: boolean;
  definition: InterviewDefinition;
  questionAudioMap: Record<string, string>;
  currentQuestionId: string;
  includeStartNode?: boolean;
}): void {
  const { enabled, definition, questionAudioMap, currentQuestionId, includeStartNode = false } =
    input;

  useEffect(() => {
    if (!enabled) return;
    const urls = resolveUpcomingPromptAudioUrls({
      definition,
      questionAudioMap,
      currentQuestionId,
      includeStartNode,
    });
    prewarmQuestionAudioUrls(urls);
    prewarmUpcomingPromptMedia({
      definition,
      currentQuestionId,
      includeStartNode,
    });
  }, [currentQuestionId, definition, enabled, includeStartNode, questionAudioMap]);
}
