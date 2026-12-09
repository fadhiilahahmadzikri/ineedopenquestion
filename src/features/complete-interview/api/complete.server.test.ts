import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionWithInterview } from '@/entities/session/server';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const markCompletedMock = vi.fn().mockResolvedValue(undefined);
const appendEventsMock = vi.fn().mockResolvedValue(undefined);
const listActiveAnswersMock = vi.fn().mockResolvedValue([{ questionId: 'p1', polarity: null }]);

vi.mock('@/entities/answer/server', () => ({
  listActiveAnswers: (...args: unknown[]) => listActiveAnswersMock(...args),
}));

vi.mock('@/entities/session/server', () => ({
  markSessionCompleted: (...args: unknown[]) => markCompletedMock(...args),
  appendSessionEvents: (...args: unknown[]) => appendEventsMock(...args),
}));

import { completeSessionUseCase } from './complete.server';

function makeSession(
  overrides: Partial<SessionWithInterview> = {},
  selfieMode: 'disabled' | 'optional' | 'required' = 'disabled',
): SessionWithInterview {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    presenceKey: 'p-key',
    tenantId: 'org_test_1',
    interviewId: '22222222-2222-4222-8222-222222222222',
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
        ...(selfieMode !== 'disabled'
          ? { selfie: { mode: selfieMode, aspectRatio: '1:1' } }
          : {}),
      },
      start: 'p1',
      questions: [
        { id: 'p1', type: 'open', prompt: 'Pertanyaan satu?', optional: false, maxAnswerSeconds: 60, next: 'end' },
        { id: 'end', type: 'end', title: 'Selesai', message: 'Terima kasih' },
      ],
    },
    ...overrides,
  };
}

describe('completeSessionUseCase selfie enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listActiveAnswersMock.mockResolvedValue([{ questionId: 'p1', polarity: null }]);
  });

  it('rejects completion with 422 SELFIE_REQUIRED when selfie is required and missing', async () => {
    const res = await completeSessionUseCase(makeSession({}, 'required'));

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.SELFIE_REQUIRED);
      expect(res.error.status).toBe(422);
    }
    expect(markCompletedMock).not.toHaveBeenCalled();
  });

  it('allows completion when selfie is optional and not captured', async () => {
    const res = await completeSessionUseCase(makeSession({}, 'optional'));

    expect(res).toEqual({ ok: true, value: { ok: true } });
    expect(markCompletedMock).toHaveBeenCalledTimes(1);
  });

  it('allows completion when selfie is required and present', async () => {
    const res = await completeSessionUseCase(
      makeSession(
        {
          selfiePath: '22222222-2222-4222-8222-222222222222/11111111-1111-4111-8111-111111111111/selfie-1.webp',
          selfieStorageProvider: 'r2',
        },
        'required',
      ),
    );

    expect(res).toEqual({ ok: true, value: { ok: true } });
    expect(markCompletedMock).toHaveBeenCalledTimes(1);
  });
});
