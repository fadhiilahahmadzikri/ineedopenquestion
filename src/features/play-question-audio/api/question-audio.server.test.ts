import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const resolveAccessMock = vi.fn();

vi.mock('@/entities/interview-share/server', () => ({
  resolveRespondentInterviewAccess: (...args: unknown[]) => resolveAccessMock(...args),
}));

vi.mock('@/entities/interview/server', () => ({
  saveQuestionAudioSrt: vi.fn(),
}));

import { streamPublicQuestionAudioUseCase } from './question-audio.server';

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
});
