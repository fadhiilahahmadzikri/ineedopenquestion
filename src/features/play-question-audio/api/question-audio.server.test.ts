import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewDefinition } from '@/entities/interview';
import { OPENING_GREETING_ID } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const resolveAccessMock = vi.fn();

vi.mock('@/entities/interview-share/server', () => ({
  resolveRespondentInterviewAccess: (...args: unknown[]) => resolveAccessMock(...args),
}));

vi.mock('@/entities/interview/server', () => ({
  saveQuestionAudioSrt: vi.fn(),
}));

import { resolveQuestionAudioMap, streamPublicQuestionAudioUseCase } from './question-audio.server';

describe('streamPublicQuestionAudioUseCase private access enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('denies unauthenticated private or nonexistent slugs with 401 without revealing audio', async () => {
    resolveAccessMock.mockResolvedValue({ status: 'auth_required' });
    const res = await streamPublicQuestionAudioUseCase('private-slug', 'q1', null);

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
      expect(res.error.status).toBe(401);
    }
  });

  it('denies signed-in unauthorized callers with 404 INTERVIEW_NOT_FOUND', async () => {
    resolveAccessMock.mockResolvedValue({ status: 'denied' });
    const res = await streamPublicQuestionAudioUseCase('private-slug', 'q1', null);

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.INTERVIEW_NOT_FOUND);
      expect(res.error.status).toBe(404);
    }
  });

  it('maps OPENING_GREETING_ID audio only when opening greeting is enabled', () => {
    const def: InterviewDefinition = {
      schemaVersion: 1,
      slug: 'uji-opening',
      title: 'Uji',
      locale: 'id-ID',
      settings: {
        review: { perAnswerConfirm: true, finalReview: true },
        opening: {
          enabled: true,
          message: 'Halo!',
          promptAudioUrl: 'https://cdn.example.com/opening.mp3',
        },
        maxAnswerSeconds: 90,
        retentionDays: 365,
        consent: { version: 'v1', title: 'Izin', body: 'Setuju.' },
      },
      start: 'p1',
      questions: [
        { id: 'p1', type: 'open', prompt: 'P1', next: 'end' },
        { id: 'end', type: 'end', title: 'Selesai', message: 'Terima kasih.' },
      ],
    };

    expect(resolveQuestionAudioMap('uji-opening', def)[OPENING_GREETING_ID]).toBe(
      'https://cdn.example.com/opening.mp3',
    );

    const disabledMap = resolveQuestionAudioMap('uji-opening', {
      ...def,
      settings: { ...def.settings, opening: { ...def.settings.opening, enabled: false } },
    });
    expect(disabledMap[OPENING_GREETING_ID]).toBeUndefined();
  });
});
