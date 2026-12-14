import { ApiHttpError } from '@/shared/api';
import { BULK_SRT_CONFIG, type SttFailureKind } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';

export type QuestionBulkSrtStatus = 'idle' | 'processing' | 'done' | 'error';

export type BulkSrtScope = 'smart_changed' | 'selected' | 'all';

export type BulkSrtStopReason =
  | 'completed'
  | 'cancelled'
  | 'quota_exhausted'
  | 'auth_invalid'
  | 'rate_limit_exhausted';

export interface BulkSrtRateLimitWaitState {
  questionId: string;
  questionNumber: number;
  attempt: number;
  maxAttempts: number;
  remainingSec: number;
  reasonMessage: string;
}

export interface BulkSrtItemError {
  questionId: string;
  questionNumber: number;
  message: string;
}

export interface BulkSrtExecutionResult {
  reason: BulkSrtStopReason;
  totalTargets: number;
  okCount: number;
  failCount: number;
  skippedCount: number;
  remainingCount: number;
  stoppedAtQuestionNumber: number | null;
  message: string;
  itemErrors: BulkSrtItemError[];
}

export interface ClassifiedClientSrtError {
  kind: SttFailureKind;
  waitSec: number;
  message: string;
}

function clampRetryWaitSeconds(rawSeconds: number): number {
  const safe = Number.isFinite(rawSeconds) ? Math.ceil(rawSeconds) : BULK_SRT_CONFIG.DEFAULT_RETRY_WAIT_SEC;
  return Math.max(1, Math.min(BULK_SRT_CONFIG.MAX_RETRY_WAIT_SEC, safe));
}

function parseResumeAfterSeconds(details: Record<string, unknown> | undefined): number {
  const explicitSec = details?.retryAfterSec;
  if (typeof explicitSec === 'number' && Number.isFinite(explicitSec) && explicitSec > 0) {
    return clampRetryWaitSeconds(explicitSec);
  }
  const resumeAt = details?.resumeAt;
  if (typeof resumeAt === 'string') {
    const parsedMs = Date.parse(resumeAt);
    if (Number.isFinite(parsedMs)) {
      const diffSec = Math.ceil((parsedMs - Date.now()) / 1000);
      if (diffSec > 0) return clampRetryWaitSeconds(diffSec);
    }
  }
  return BULK_SRT_CONFIG.DEFAULT_RETRY_WAIT_SEC;
}

/**
 * Classifies client HTTP errors from the SRT endpoint so the bulk queue knows whether to wait & retry,
 * halt the entire queue immediately (quota/auth), or skip only the single broken item.
 */
export function classifyClientBulkSrtError(error: unknown): ClassifiedClientSrtError {
  if (!(error instanceof ApiHttpError)) {
    return {
      kind: 'item_error',
      waitSec: 0,
      message: error instanceof Error ? error.message : 'Gagal membuat SRT audio.',
    };
  }

  const details =
    error.details && typeof error.details === 'object'
      ? (error.details as Record<string, unknown>)
      : undefined;
  const declaredKind = details?.sttFailureKind;
  const reason = typeof details?.reason === 'string' ? details.reason : '';

  if (
    declaredKind === 'auth_invalid' ||
    error.code === ERROR_CODES.STT_UNCONFIGURED ||
    error.status === 401 ||
    error.status === 403
  ) {
    return {
      kind: 'auth_invalid',
      waitSec: 0,
      message: error.message || 'Konfigurasi kunci API Groq belum valid.',
    };
  }

  if (
    declaredKind === 'quota_exhausted' ||
    reason === 'daily_limit' ||
    reason === 'billing_exhausted' ||
    error.status === 402
  ) {
    return {
      kind: 'quota_exhausted',
      waitSec: 0,
      message: error.message || 'Kuota API Groq sudah habis.',
    };
  }

  if (
    declaredKind === 'rate_limit' ||
    error.code === ERROR_CODES.RATE_LIMITED ||
    error.status === 429
  ) {
    return {
      kind: 'rate_limit',
      waitSec: parseResumeAfterSeconds(details),
      message: error.message || 'API meminta jeda karena rate limit.',
    };
  }

  return {
    kind: 'item_error',
    waitSec: 0,
    message: error.message || `Permintaan gagal (HTTP ${error.status}).`,
  };
}

export function isAbortLikeError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
