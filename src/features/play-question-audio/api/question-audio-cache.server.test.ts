import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const fetchExternalAudioBufferMock = vi.fn();

vi.mock('@/shared/lib/http', () => ({
  fetchExternalAudioBuffer: (...args: unknown[]) => fetchExternalAudioBufferMock(...args),
}));

import {
  buildCachedAudioRangeResponse,
  clearQuestionAudioServerCaches,
  getOrFetchCachedDriveAudio,
} from './question-audio-cache.server';

const MESSAGES = {
  unaccessibleMessage: 'Tidak dapat diakses',
  rejectHtmlMessage: 'HTML ditolak',
  tooLargeMessage: 'Terlalu besar',
};

describe('question-audio-cache.server', () => {
  beforeEach(() => {
    clearQuestionAudioServerCaches();
    vi.clearAllMocks();
  });

  it('coalesces 10 concurrent requests for the same Drive fileId into 1 upstream fetch and caches it', async () => {
    const sampleBytes = Uint8Array.from([10, 20, 30, 40, 50, 60]);
    fetchExternalAudioBufferMock.mockImplementation(async () => {
      await Promise.resolve();
      return ok({
        buffer: sampleBytes.buffer.slice(0),
        mime: 'audio/mpeg',
        etag: '"etag-1"',
      });
    });

    const batch = await Promise.all(
      Array.from({ length: 10 }, () => getOrFetchCachedDriveAudio('file-123', MESSAGES)),
    );

    expect(fetchExternalAudioBufferMock).toHaveBeenCalledTimes(1);
    for (const item of batch) {
      expect(item.ok).toBe(true);
      if (item.ok) {
        expect(Array.from(item.value.bytes)).toEqual([10, 20, 30, 40, 50, 60]);
      }
    }

    const warmHit = await getOrFetchCachedDriveAudio('file-123', MESSAGES);
    expect(warmHit.ok).toBe(true);
    expect(fetchExternalAudioBufferMock).toHaveBeenCalledTimes(1);
  });

  it('retries transient 429/502 upstream errors and serves exact 200, 206, and 416 byte range slices', async () => {
    const transientErr: AppError = {
      code: ERROR_CODES.AUDIO_UNACCESSIBLE,
      status: 502,
      message: 'Bad Gateway',
    };
    const payload = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

    fetchExternalAudioBufferMock
      .mockResolvedValueOnce(err(transientErr))
      .mockResolvedValueOnce(
        ok({
          buffer: payload.buffer.slice(0),
          mime: 'audio/mp4',
          etag: '"v1"',
        }),
      );

    const fetched = await getOrFetchCachedDriveAudio('file-retry', MESSAGES);
    expect(fetchExternalAudioBufferMock).toHaveBeenCalledTimes(2);
    expect(fetched.ok).toBe(true);
    if (!fetched.ok) return;

    const fullRes = buildCachedAudioRangeResponse(fetched.value, null, 'public, max-age=300');
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers.get('Accept-Ranges')).toBe('bytes');
    expect(new Uint8Array(await fullRes.arrayBuffer())).toEqual(payload);

    const partialRes = buildCachedAudioRangeResponse(fetched.value, 'bytes=2-5', 'public, max-age=300');
    expect(partialRes.status).toBe(206);
    expect(partialRes.headers.get('Content-Range')).toBe('bytes 2-5/10');
    expect(new Uint8Array(await partialRes.arrayBuffer())).toEqual(Uint8Array.from([2, 3, 4, 5]));

    const invalidRes = buildCachedAudioRangeResponse(fetched.value, 'bytes=99-120', 'public, max-age=300');
    expect(invalidRes.status).toBe(416);
    expect(invalidRes.headers.get('Content-Range')).toBe('bytes */10');
  });
});
