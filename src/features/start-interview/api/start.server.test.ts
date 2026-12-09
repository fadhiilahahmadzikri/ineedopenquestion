import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const resolveAccessMock = vi.fn();
const createSessionRecordMock = vi.fn().mockResolvedValue({ id: 'sess_new' });
const appendSessionEventsMock = vi.fn().mockResolvedValue(undefined);

vi.mock('@/entities/interview-share/server', () => ({
  resolveRespondentInterviewAccess: (...args: unknown[]) => resolveAccessMock(...args),
}));

vi.mock('@/entities/session/server', () => ({
  createSessionRecord: (...args: unknown[]) => createSessionRecordMock(...args),
  appendSessionEvents: (...args: unknown[]) => appendSessionEventsMock(...args),
}));

vi.mock('@/shared/lib/crypto', () => ({
  generateSessionSecret: () => 'sec_1',
  hashSessionSecret: () => 'hash_1',
}));

import { startSessionUseCase } from './start.server';

describe('startSessionUseCase private share session binding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when private interview start is attempted unauthenticated', async () => {
    resolveAccessMock.mockResolvedValue({ status: 'auth_required' });
    const res = await startSessionUseCase(
      {
        slug: 'rahasia',
        consent: { version: 'v1' },
        capability: {
          userAgent: 'UA',
          browserFamily: 'chrome',
          platform: 'desktop',
          isInAppBrowser: false,
          hasMediaDevices: true,
          hasMediaRecorder: true,
          preferredAudioMime: 'audio/webm',
          speechRecognitionSupported: true,
          captureStrategy: 'mediarecorder_only',
        },
      },
      'UA',
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
      expect(res.error.status).toBe(401);
    }
    expect(createSessionRecordMock).not.toHaveBeenCalled();
  });

  it('binds respondentClerkUserId and interviewShareId when starting an authorized private interview', async () => {
    resolveAccessMock.mockResolvedValue({
      status: 'private_allowed',
      interview: {
        interviewId: 'int_1',
        tenantId: 'org_1',
        slug: 'rahasia',
        title: 'Private',
        visibility: 'private',
        definition: {
          locale: 'id-ID',
          settings: { consent: { version: 'v1' } },
        },
      },
      viewer: {
        clerkUserId: 'user_99',
        primaryVerifiedEmail: 'guest@klinik.id',
        verifiedEmails: ['guest@klinik.id'],
      },
      share: {
        id: 'share_42',
        email: 'guest@klinik.id',
        status: 'accepted',
        expiresAt: null,
      },
    });

    const res = await startSessionUseCase(
      {
        slug: 'rahasia',
        consent: { version: 'v1' },
        capability: {
          userAgent: 'UA',
          browserFamily: 'chrome',
          platform: 'desktop',
          isInAppBrowser: false,
          hasMediaDevices: true,
          hasMediaRecorder: true,
          preferredAudioMime: 'audio/webm',
          speechRecognitionSupported: true,
          captureStrategy: 'mediarecorder_only',
        },
      },
      'UA',
    );

    expect(res.ok).toBe(true);
    expect(createSessionRecordMock).toHaveBeenCalledWith(
      expect.objectContaining({
        interviewId: 'int_1',
        respondentClerkUserId: 'user_99',
        interviewShareId: 'share_42',
      }),
    );
  });
});
