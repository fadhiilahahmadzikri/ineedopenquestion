import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionWithInterview } from '@/entities/session/server';
import { ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const mockHead = vi.fn();
const mockDownload = vi.fn();
const mockRemove = vi.fn();
const mockProbe = vi.fn();
const mockGetDriverById = vi.fn();
const mockRemoveAcrossProviders = vi.fn();
const mockUpdateSelfieTx = vi.fn();

vi.mock('@/entities/session/server', () => ({
  updateSessionSelfieTx: (...args: unknown[]) => mockUpdateSelfieTx(...args),
}));

vi.mock('@/shared/api/server', () => ({
  getStorageDriverById: (...args: unknown[]) => mockGetDriverById(...args),
  probeImageBinary: (...args: unknown[]) => mockProbe(...args),
  removeObjectsAcrossProviders: (...args: unknown[]) => mockRemoveAcrossProviders(...args),
}));

import { commitSelfieUseCase } from './selfie-commit.server';

const INTERVIEW_ID = '22222222-2222-4222-8222-222222222222';
const SESSION_ID = '11111111-1111-4111-8111-111111111111';

function makeSession(mode: 'optional' | 'required' | 'disabled' = 'required'): SessionWithInterview {
  return {
    id: SESSION_ID,
    presenceKey: 'p-key',
    tenantId: 'org_test_1',
    interviewId: INTERVIEW_ID,
    interviewSlug: 'demo',
    interviewVisibility: 'public',
    respondentClerkUserId: null,
    interviewShareId: null,
    status: 'in_progress',
    tokenHash: 'hash',
    locale: 'id-ID',
    consentTextVersion: 'v1',
    consentedAt: new Date(),
    startedAt: new Date(),
    lastSeenAt: new Date(),
    completedAt: null,
    blockedAt: null,
    selfiePath: null,
    selfieStorageProvider: null,
    selfieMime: null,
    selfieSizeBytes: null,
    selfieWidth: null,
    selfieHeight: null,
    selfieCapturedAt: null,
    metadata: {},
    definition: {
      schemaVersion: 1,
      slug: 'demo',
      title: 'Demo',
      locale: 'id-ID',
      settings: {
        review: { perAnswerConfirm: true, finalReview: true },
        maxAnswerSeconds: 60,
        retentionDays: 30,
        consent: { version: 'v1', title: 'Consent', body: 'Consent body' },
        ...(mode !== 'disabled' ? { selfie: { mode, aspectRatio: '1:1' } } : {}),
      },
      start: 'p1',
      questions: [
        { id: 'p1', type: 'open', prompt: 'Pertanyaan satu?', optional: false, maxAnswerSeconds: 60, next: 'end' },
        { id: 'end', type: 'end', title: 'Selesai', message: 'Terima kasih' },
      ],
    },
  };
}

describe('commitSelfieUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDriverById.mockReturnValue(
      ok({
        id: 'r2',
        headObject: mockHead,
        download: mockDownload,
        removeObjects: mockRemove,
      }),
    );
    mockRemove.mockResolvedValue(ok(undefined));
    mockRemoveAcrossProviders.mockResolvedValue({ deletedCount: 1, failed: [] });
  });

  it('deletes invalid binary upload when probeImageBinary rejects it', async () => {
    const key = `${INTERVIEW_ID}/${SESSION_ID}/selfie-bad.webp`;
    mockHead.mockResolvedValue(ok({ exists: true, contentLength: 200, contentType: 'image/webp' }));
    mockDownload.mockResolvedValue(ok(new Uint8Array([1, 2, 3, 4])));
    mockProbe.mockReturnValue(
      err({ code: ERROR_CODES.IMAGE_UNREADABLE, message: 'Bad binary', status: 422 }),
    );

    const res = await commitSelfieUseCase(makeSession('required'), { provider: 'r2', path: key });

    expect(res.ok).toBe(false);
    expect(mockRemove).toHaveBeenCalledWith({ kind: 'image', keys: [key] });
    expect(mockUpdateSelfieTx).not.toHaveBeenCalled();
  });

  it('cleans up orphan object if DB update fails after upload verification', async () => {
    const key = `${INTERVIEW_ID}/${SESSION_ID}/selfie-orphan.webp`;
    mockHead.mockResolvedValue(ok({ exists: true, contentLength: 1024, contentType: 'image/webp' }));
    mockDownload.mockResolvedValue(ok(new Uint8Array(1024)));
    mockProbe.mockReturnValue(ok({ mime: 'image/webp', width: 720, height: 720 }));
    mockUpdateSelfieTx.mockRejectedValue(new Error('DB connection lost'));

    await expect(
      commitSelfieUseCase(makeSession('required'), { provider: 'r2', path: key }),
    ).rejects.toThrow('DB connection lost');

    expect(mockRemove).toHaveBeenCalledWith({ kind: 'image', keys: [key] });
    expect(mockRemoveAcrossProviders).not.toHaveBeenCalled();
  });

  it('commits selfie metadata and cleans up superseded previous selfie across providers', async () => {
    const key = `${INTERVIEW_ID}/${SESSION_ID}/selfie-new.webp`;
    const oldKey = `${INTERVIEW_ID}/${SESSION_ID}/selfie-old.jpg`;
    mockHead.mockResolvedValue(ok({ exists: true, contentLength: 2048, contentType: 'image/webp' }));
    mockDownload.mockResolvedValue(ok(new Uint8Array(2048)));
    mockProbe.mockReturnValue(ok({ mime: 'image/webp', width: 720, height: 720 }));
    mockUpdateSelfieTx.mockResolvedValue(
      ok({
        previousSelfie: { provider: 'supabase', key: oldKey },
        selfieCapturedAt: '2026-12-09T12:00:00.000Z',
      }),
    );

    const res = await commitSelfieUseCase(makeSession('required'), { provider: 'r2', path: key });

    expect(res).toEqual({
      ok: true,
      value: {
        selfieCapturedAt: '2026-12-09T12:00:00.000Z',
        width: 720,
        height: 720,
        sizeBytes: 2048,
        mime: 'image/webp',
      },
    });
    expect(mockRemoveAcrossProviders).toHaveBeenCalledWith([
      { provider: 'supabase', kind: 'image', key: oldKey },
    ]);
  });
});
