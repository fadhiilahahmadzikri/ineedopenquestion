import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const mockEnv: Record<string, string | undefined> = {
  R2_ACCOUNT_ID: 'acct-123456',
  R2_ACCESS_KEY_ID: 'key-id',
  R2_SECRET_ACCESS_KEY: 'secret-key',
  R2_BUCKET_AUDIO: 'audio-bucket',
  R2_BUCKET_IMAGES: 'images-bucket',
};

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => mockEnv,
}));

import { R2StorageDriver } from './r2.driver';

describe('R2StorageDriver', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnv.R2_ACCOUNT_ID = 'acct-123456';
    mockEnv.R2_ACCESS_KEY_ID = 'key-id';
    mockEnv.R2_SECRET_ACCESS_KEY = 'secret-key';
    mockEnv.R2_BUCKET_AUDIO = 'audio-bucket';
    mockEnv.R2_BUCKET_IMAGES = 'images-bucket';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports missing R2 environment variables explicitly without fallback', async () => {
    mockEnv.R2_SECRET_ACCESS_KEY = undefined;
    const driver = new R2StorageDriver();

    expect(driver.isConfigured()).toBe(false);
    expect(driver.getMissingConfigKeys()).toEqual(['R2_SECRET_ACCESS_KEY']);

    const res = await driver.createSignedUpload({
      kind: 'image',
      key: 'i1/s1/selfie-1.webp',
      contentType: 'image/webp',
      maxBytes: 5_000_000,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED);
      expect(res.error.status).toBe(503);
    }
  });

  it('signs presigned PUT URL including content-type header in X-Amz-SignedHeaders', async () => {
    const driver = new R2StorageDriver();
    const res = await driver.createSignedUpload({
      kind: 'audio',
      key: 'i1/s1/a1.webm',
      contentType: 'audio/webm',
      maxBytes: 10_000_000,
    });

    expect(res.ok).toBe(true);
    if (res.ok && res.value.strategy === 'http_put') {
      const url = new URL(res.value.url);
      expect(url.hostname).toBe('acct-123456.r2.cloudflarestorage.com');
      expect(url.pathname).toBe('/audio-bucket/i1/s1/a1.webm');
      expect(url.searchParams.get('X-Amz-SignedHeaders')).toContain('content-type');
      expect(res.value.headers['Content-Type']).toBe('audio/webm');
    }
  });

  it('handles HEAD 404 as null and parses S3 ListObjectsV2 XML across pages', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          `<?xml version="1.0" encoding="UTF-8"?>
          <ListBucketResult>
            <IsTruncated>false</IsTruncated>
            <Contents>
              <Key>i1/s1/selfie-1.webp</Key>
              <Size>4321</Size>
              <LastModified>2026-12-09T00:00:00.000Z</LastModified>
            </Contents>
          </ListBucketResult>`,
          { status: 200, headers: { 'Content-Type': 'application/xml' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const driver = new R2StorageDriver();
    const headRes = await driver.headObject({ kind: 'image', key: 'i1/s1/missing.webp' });
    expect(headRes).toEqual({ ok: true, value: null });

    const listRes = await driver.listObjects({ kind: 'image', prefix: 'i1/' });
    expect(listRes.ok).toBe(true);
    if (listRes.ok) {
      expect(listRes.value).toHaveLength(1);
      expect(listRes.value[0]?.key).toBe('i1/s1/selfie-1.webp');
      expect(listRes.value[0]?.sizeBytes).toBe(4321);
    }
  });
});
