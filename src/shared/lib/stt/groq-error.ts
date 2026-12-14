import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import type { SttFailureKind } from '@/shared/config';

interface ParsedGroqErrorPayload {
  code?: string;
  type?: string;
  message?: string;
}

const QUOTA_EXHAUSTED_RE =
  /insufficient[_\s-]?quota|daily[_\s-]?limit|per\s*day|requests\s*per\s*day|audio\s*seconds\s*per\s*day|spend\s*limit|credit\s*balance|billing/i;

function extractGroqErrorFields(rawBody: unknown): ParsedGroqErrorPayload {
  if (!rawBody || typeof rawBody !== 'object') return {};
  const errObj = (rawBody as { error?: unknown }).error;
  if (!errObj || typeof errObj !== 'object') return {};
  const rec = errObj as Record<string, unknown>;
  return {
    code: typeof rec.code === 'string' ? rec.code.trim().toLowerCase() : undefined,
    type: typeof rec.type === 'string' ? rec.type.trim().toLowerCase() : undefined,
    message: typeof rec.message === 'string' ? rec.message.trim() : undefined,
  };
}

function parseWaitSecondsFromMessage(message?: string): number | null {
  if (!message) return null;
  const minMatch = /(\d+)\s*m(?:in(?:utes?)?)?\s*(?:(\d+(?:\.\d+)?)\s*s)?/i.exec(message);
  if (minMatch?.[1]) {
    const mins = Number.parseInt(minMatch[1], 10);
    const secs = minMatch[2] ? Math.ceil(Number.parseFloat(minMatch[2])) : 0;
    if (Number.isFinite(mins)) return mins * 60 + secs;
  }
  const secMatch = /try again in\s+(\d+(?:\.\d+)?)\s*s/i.exec(message);
  if (secMatch?.[1]) {
    const parsed = Math.ceil(Number.parseFloat(secMatch[1]));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

/**
 * Maps Groq Whisper HTTP status & error payload into canonical AppError details so
 * bulk callers can separate transient rate-limit waits from permanent quota exhaustion.
 */
export function classifyGroqHttpError(
  status: number,
  rawBody: unknown,
  retryAfterSec: number | null,
): { appError: AppError; kind: SttFailureKind; recordedCode: string; waitSec: number | null } {
  const fields = extractGroqErrorFields(rawBody);
  const combined = `${fields.code ?? ''} ${fields.type ?? ''} ${fields.message ?? ''}`;

  if (status === 402 || QUOTA_EXHAUSTED_RE.test(combined)) {
    const httpStatus = status === 429 ? 429 : 402;
    return {
      kind: 'quota_exhausted',
      recordedCode: fields.code || ERROR_CODES.RATE_LIMITED,
      waitSec: null,
      appError: appError(
        ERROR_CODES.RATE_LIMITED,
        fields.message || 'Kuota atau saldo API Groq telah habis. Operasi dihentikan agar sisa kuota aman.',
        httpStatus,
        {
          sttFailureKind: 'quota_exhausted' satisfies SttFailureKind,
          reason: status === 402 ? 'billing_exhausted' : 'daily_limit',
        },
      ),
    };
  }

  if (status === 401 || status === 403 || fields.code === 'invalid_api_key') {
    return {
      kind: 'auth_invalid',
      recordedCode: fields.code || `HTTP_${status}`,
      waitSec: null,
      appError: appError(
        ERROR_CODES.STT_UNCONFIGURED,
        fields.message || 'Kunci API Groq tidak valid atau tidak memiliki izin akses.',
        status,
        {
          sttFailureKind: 'auth_invalid' satisfies SttFailureKind,
          reason: 'api_key_invalid',
        },
      ),
    };
  }

  if (status === 429) {
    const waitSec = retryAfterSec ?? parseWaitSecondsFromMessage(fields.message) ?? 20;
    const resumeAt = new Date(Date.now() + waitSec * 1000).toISOString();
    return {
      kind: 'rate_limit',
      recordedCode: fields.code || ERROR_CODES.RATE_LIMITED,
      waitSec,
      appError: appError(
        ERROR_CODES.RATE_LIMITED,
        `Batas permintaan Groq API sementara tercapai. Menunggu ${waitSec} detik sebelum mencoba lagi.`,
        429,
        {
          sttFailureKind: 'rate_limit' satisfies SttFailureKind,
          retryAfterSec: waitSec,
          resumeAt,
          reason: 'provider_429',
        },
      ),
    };
  }

  return {
    kind: 'item_error',
    recordedCode: fields.code || `HTTP_${status}`,
    waitSec: null,
    appError: appError(
      ERROR_CODES.STT_FAILED,
      fields.message ? `Groq Whisper API (${status}): ${fields.message}` : `Groq Whisper API HTTP ${status}`,
      502,
      { sttFailureKind: 'item_error' satisfies SttFailureKind },
    ),
  };
}
