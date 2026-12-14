import 'server-only';
import { createHash } from 'node:crypto';
import { inferAudioContentType } from '@/entities/interview';
import {
  BULK_SRT_CONFIG,
  GROQ_PIPELINE_CONFIG,
  QUESTION_AUDIO_CONFIG,
  type PromptAudioSrtMeta,
  type SrtFreshnessStatus,
} from '@/shared/config';
import { fetchExternalAudioBuffer, probeRemoteAudioHeaders } from '@/shared/lib/http';
import { AUDIO_FETCH_MESSAGES, resolveExternalAudioUpstreamUrl } from './question-audio.server';

export interface QuestionSrtFreshnessCheckItem {
  questionId: string;
  promptAudioUrl: string;
  hasSrt: boolean;
  promptAudioSrtSourceUrl?: string;
  promptAudioSrtAudioSha256?: string;
  promptAudioSrtMeta?: PromptAudioSrtMeta;
}

export interface QuestionSrtFreshnessCheckResult {
  questionId: string;
  status: SrtFreshnessStatus;
  needsRegen: boolean;
  reason: string;
}

function normalizeUrlForCompare(raw?: string): string {
  return raw?.trim() ?? '';
}

function hasHeaderMismatch(
  stored: PromptAudioSrtMeta | undefined,
  remote: { etag: string | null; lastModified: string | null; contentLength: number | null },
): { matchedStrongValidator: boolean; changed: boolean; reason?: string } {
  if (!stored) return { matchedStrongValidator: false, changed: false };
  if (stored.etag && remote.etag) {
    if (stored.etag !== remote.etag) {
      return { matchedStrongValidator: false, changed: true, reason: 'ETag audio di server berubah.' };
    }
    return { matchedStrongValidator: true, changed: false };
  }
  if (stored.lastModified && remote.lastModified) {
    if (stored.lastModified !== remote.lastModified) {
      return {
        matchedStrongValidator: false,
        changed: true,
        reason: 'Waktu modifikasi audio berubah.',
      };
    }
    return { matchedStrongValidator: true, changed: false };
  }
  if (
    stored.contentLength !== null &&
    stored.contentLength !== undefined &&
    remote.contentLength !== null &&
    stored.contentLength !== remote.contentLength
  ) {
    return { matchedStrongValidator: false, changed: true, reason: 'Ukuran file audio berubah.' };
  }
  return { matchedStrongValidator: false, changed: false };
}

async function inspectSingleItemFreshness(
  item: QuestionSrtFreshnessCheckItem,
): Promise<QuestionSrtFreshnessCheckResult> {
  const currentUrl = normalizeUrlForCompare(item.promptAudioUrl);
  if (!item.hasSrt) {
    return {
      questionId: item.questionId,
      status: 'missing_srt',
      needsRegen: true,
      reason: 'Subtitle SRT belum dibuat.',
    };
  }

  const previousUrl = normalizeUrlForCompare(item.promptAudioSrtSourceUrl);
  if (previousUrl && previousUrl !== currentUrl) {
    return {
      questionId: item.questionId,
      status: 'url_changed',
      needsRegen: true,
      reason: 'Tautan audio berubah sejak SRT terakhir dibuat.',
    };
  }

  const hasStoredFingerprint = Boolean(
    previousUrl ||
      item.promptAudioSrtAudioSha256 ||
      item.promptAudioSrtMeta?.etag ||
      item.promptAudioSrtMeta?.lastModified ||
      item.promptAudioSrtMeta?.contentLength !== undefined,
  );
  if (!hasStoredFingerprint) {
    return {
      questionId: item.questionId,
      status: 'unverified',
      needsRegen: true,
      reason: 'SRT lama belum menyimpan sidik audio (disarankan verifikasi ulang).',
    };
  }

  const resolved = await resolveExternalAudioUpstreamUrl(currentUrl);
  if (!resolved.ok) {
    return {
      questionId: item.questionId,
      status: 'probe_failed',
      needsRegen: false,
      reason: resolved.error.message,
    };
  }

  const headRes = await probeRemoteAudioHeaders(resolved.value, {
    maxBytes: GROQ_PIPELINE_CONFIG.SOURCE_MAX_BYTES,
    fetchTimeoutMs: QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS,
    resolveContentType: inferAudioContentType,
    ...AUDIO_FETCH_MESSAGES,
    tooLargeMessage: 'Ukuran file audio melebihi batas analisis 24 MB.',
  });

  if (headRes.ok) {
    const cmp = hasHeaderMismatch(item.promptAudioSrtMeta, headRes.value);
    if (cmp.changed) {
      return {
        questionId: item.questionId,
        status: 'audio_modified',
        needsRegen: true,
        reason: cmp.reason ?? 'File audio di URL yang sama telah diperbarui.',
      };
    }
    if (cmp.matchedStrongValidator) {
      return {
        questionId: item.questionId,
        status: 'up_to_date',
        needsRegen: false,
        reason: 'Audio cocok dengan SRT saat ini.',
      };
    }
  }

  if (item.promptAudioSrtAudioSha256) {
    const fetched = await fetchExternalAudioBuffer(resolved.value, {
      maxBytes: GROQ_PIPELINE_CONFIG.SOURCE_MAX_BYTES,
      fetchTimeoutMs: QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS,
      resolveContentType: inferAudioContentType,
      ...AUDIO_FETCH_MESSAGES,
      tooLargeMessage: 'Ukuran file audio melebihi batas analisis 24 MB.',
    });
    if (!fetched.ok) {
      return {
        questionId: item.questionId,
        status: 'probe_failed',
        needsRegen: false,
        reason: fetched.error.message,
      };
    }
    const currentHash = createHash('sha256')
      .update(Buffer.from(fetched.value.buffer))
      .digest('hex');
    if (currentHash !== item.promptAudioSrtAudioSha256) {
      return {
        questionId: item.questionId,
        status: 'audio_modified',
        needsRegen: true,
        reason: 'Isi file audio (SHA-256) berubah meski URL sama.',
      };
    }
    return {
      questionId: item.questionId,
      status: 'up_to_date',
      needsRegen: false,
      reason: 'Checksum audio cocok dengan SRT saat ini.',
    };
  }

  return {
    questionId: item.questionId,
    status: headRes.ok ? 'up_to_date' : 'probe_failed',
    needsRegen: false,
    reason: headRes.ok
      ? 'Metadata URL audio sesuai dengan SRT terakhir.'
      : headRes.error.message,
  };
}

/**
 * Inspects question audio URLs & remote validators at zero Groq quota cost
 * to identify missing SRTs and audio files overwritten in-place at the same URL.
 */
export async function checkQuestionAudioSrtFreshnessUseCase(
  items: readonly QuestionSrtFreshnessCheckItem[],
): Promise<QuestionSrtFreshnessCheckResult[]> {
  const results = new Array<QuestionSrtFreshnessCheckResult>(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      const item = items[idx];
      if (!item) continue;
      results[idx] = await inspectSingleItemFreshness(item);
    }
  }

  const concurrency = Math.min(BULK_SRT_CONFIG.SMART_CHECK_CONCURRENCY, Math.max(1, items.length));
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}
