'use client';

import {
  collectUpcomingQuestionIds,
  resolveQuestionMediaPresentation,
  type InterviewDefinition,
} from '@/entities/interview';
import { OPENING_GREETING_ID, QUESTION_AUDIO_CONFIG } from '@/shared/config';

const preconnectedOrigins = new Set<string>();
const preloadedImageUrls = new Set<string>();

function ensureOriginPreconnect(urlString: string): void {
  if (typeof document === 'undefined' || !document.head) return;
  try {
    const parsed = new URL(urlString, window.location.origin);
    if (parsed.protocol !== 'https:') return;
    if (parsed.origin === window.location.origin) return;
    if (preconnectedOrigins.has(parsed.origin)) return;

    preconnectedOrigins.add(parsed.origin);
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = parsed.origin;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  } catch {
    // Ignore malformed or relative URLs
  }
}

function prewarmImageUrl(url: string | null | undefined): void {
  if (typeof Image === 'undefined' || !url) return;
  const trimmed = url.trim();
  if (!trimmed || preloadedImageUrls.has(trimmed)) return;
  preloadedImageUrls.add(trimmed);
  const img = new Image();
  img.decoding = 'async';
  img.src = trimmed;
}

/**
 * Optimistically pre-connects media embed origins (YouTube, Vimeo, Drive) and pre-decodes
 * attachment images/thumbnails for the current and upcoming reachable interview questions.
 */
export function prewarmUpcomingPromptMedia(input: {
  definition: InterviewDefinition;
  currentQuestionId: string;
  includeStartNode?: boolean;
}): void {
  if (typeof window === 'undefined') return;

  const { definition, currentQuestionId, includeStartNode = false } = input;
  const questionById = new Map(definition.questions.map((q) => [q.id, q] as const));
  const upcomingIds = collectUpcomingQuestionIds(
    definition,
    currentQuestionId,
    QUESTION_AUDIO_CONFIG.PRELOAD_LOOKAHEAD_COUNT,
    includeStartNode,
  );
  const orderedIds =
    currentQuestionId !== OPENING_GREETING_ID ? [currentQuestionId, ...upcomingIds] : upcomingIds;

  for (const qId of orderedIds) {
    const question = questionById.get(qId);
    if (!question || question.type === 'end' || !question.promptMedia) continue;

    const resolved = resolveQuestionMediaPresentation(question.promptMedia, {
      publicInterviewSlug: definition.slug,
      questionId: question.id,
    });
    if (!resolved) continue;

    ensureOriginPreconnect(resolved.src);
    if (resolved.fallbackEmbedSrc) ensureOriginPreconnect(resolved.fallbackEmbedSrc);
    if (resolved.thumbnailUrl) ensureOriginPreconnect(resolved.thumbnailUrl);

    if (resolved.mode === 'image') {
      prewarmImageUrl(resolved.src);
    } else if (resolved.thumbnailUrl) {
      prewarmImageUrl(resolved.thumbnailUrl);
    }
  }
}
