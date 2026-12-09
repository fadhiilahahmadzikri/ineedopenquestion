import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiHttpError } from '@/shared/api';

const uploadSpy = vi.fn();

vi.mock('idb-keyval', () => {
  const store = new Map<string, unknown>();
  return {
    get: vi.fn(async (k: string) => store.get(k)),
    set: vi.fn(async (k: string, v: unknown) => {
      store.set(k, v);
    }),
  };
});

vi.mock('../api/selfie.client', () => ({
  uploadAndCommitSelfieClient: (...args: unknown[]) => uploadSpy(...args),
}));

import {
  enqueueSelfieUpload,
  retryFailedSelfieOutbox,
  waitForSelfieOutboxSettled,
} from './selfie-outbox';

describe('selfie background outbox', () => {
  let createObjectURLSpy: ReturnType<typeof vi.spyOn>;
  let revokeObjectURLSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    uploadSpy.mockReset();
    let seq = 0;
    createObjectURLSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:selfie-${++seq}`);
    revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    createObjectURLSpy.mockRestore();
    revokeObjectURLSpy.mockRestore();
  });

  it('queues selfie and resolves preview URL immediately while upload finishes in background', async () => {
    let resolveUpload!: (val: unknown) => void;
    uploadSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveUpload = resolve;
        }),
    );

    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' });
    const queued = await enqueueSelfieUpload({
      sessionId: 'ses-bg-1',
      blob,
      mime: 'image/webp',
    });

    expect(queued.previewUrl).toBe('blob:selfie-1');

    const waitPromise = waitForSelfieOutboxSettled('ses-bg-1');
    await vi.waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledTimes(1);
    });
    resolveUpload({
      selfieCapturedAt: '2026-12-09T00:00:00.000Z',
      width: 640,
      height: 640,
      sizeBytes: 3,
      mime: 'image/webp',
    });

    const settled = await waitPromise;
    expect(settled).toEqual({ ok: true });
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(uploadSpy).toHaveBeenCalledWith('ses-bg-1', blob, 'image/webp');
  });

  it('marks non-retryable 422 failure clearly and allows manual retry', async () => {
    uploadSpy.mockRejectedValueOnce(
      new ApiHttpError('image_unreadable', 'Gambar rusak', 422),
    );

    const blob = new Blob([new Uint8Array([9, 8])], { type: 'image/jpeg' });
    await enqueueSelfieUpload({
      sessionId: 'ses-bg-2',
      blob,
      mime: 'image/jpeg',
    });

    const firstSettle = await waitForSelfieOutboxSettled('ses-bg-2');
    expect(firstSettle).toEqual({ ok: false, errorCode: 'image_unreadable' });

    uploadSpy.mockResolvedValueOnce({
      selfieCapturedAt: '2026-12-09T00:01:00.000Z',
      width: 640,
      height: 480,
      sizeBytes: 2,
      mime: 'image/jpeg',
    });
    await retryFailedSelfieOutbox('ses-bg-2');
    const secondSettle = await waitForSelfieOutboxSettled('ses-bg-2');
    expect(secondSettle).toEqual({ ok: true });
  });
});
