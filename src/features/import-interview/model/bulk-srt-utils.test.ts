import { describe, expect, it } from 'vitest';
import { ApiHttpError } from '@/shared/api';
import { BULK_SRT_CONFIG } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { classifyClientBulkSrtError } from './bulk-srt-utils';

describe('classifyClientBulkSrtError', () => {
  it('classifies HTTP 429 rate_limit responses with bounded waitSec from retryAfterSec', () => {
    const error = new ApiHttpError(ERROR_CODES.RATE_LIMITED, 'Too many requests', 429, {
      sttFailureKind: 'rate_limit',
      retryAfterSec: 22,
    });

    const classified = classifyClientBulkSrtError(error);
    expect(classified.kind).toBe('rate_limit');
    expect(classified.waitSec).toBe(22);

    const cappedError = new ApiHttpError(ERROR_CODES.RATE_LIMITED, 'Too many requests', 429, {
      sttFailureKind: 'rate_limit',
      retryAfterSec: 999,
    });
    expect(classifyClientBulkSrtError(cappedError).waitSec).toBe(BULK_SRT_CONFIG.MAX_RETRY_WAIT_SEC);
  });

  it('classifies quota exhaustion (daily_limit or billing) cleanly as quota_exhausted', () => {
    const dailyError = new ApiHttpError(ERROR_CODES.RATE_LIMITED, 'Daily TPD reached', 429, {
      sttFailureKind: 'quota_exhausted',
      reason: 'daily_limit',
    });
    expect(classifyClientBulkSrtError(dailyError).kind).toBe('quota_exhausted');

    const billingError = new ApiHttpError(ERROR_CODES.INTERNAL_ERROR, 'Payment required', 402, {});
    expect(classifyClientBulkSrtError(billingError).kind).toBe('quota_exhausted');
  });

  it('classifies invalid Groq credentials as auth_invalid and unrelated errors as item_error', () => {
    const authError = new ApiHttpError(ERROR_CODES.STT_UNCONFIGURED, 'Invalid key', 401, {
      sttFailureKind: 'auth_invalid',
    });
    expect(classifyClientBulkSrtError(authError).kind).toBe('auth_invalid');

    const itemError = new ApiHttpError(ERROR_CODES.INTERNAL_ERROR, 'Bad audio stream', 422, {
      sttFailureKind: 'item_error',
    });
    expect(classifyClientBulkSrtError(itemError).kind).toBe('item_error');
  });
});
