import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES, appError } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const readSessionCookieForIdMock = vi.fn();
const verifyPrivateSessionAccessOrBlockMock = vi.fn();

vi.mock('@/entities/session/server', () => ({
  readSessionCookieForId: (...args: unknown[]) => readSessionCookieForIdMock(...args),
}));

vi.mock('@/entities/interview-share/server', () => ({
  verifyPrivateSessionAccessOrBlock: (...args: unknown[]) =>
    verifyPrivateSessionAccessOrBlockMock(...args),
}));

vi.mock('@/features/admin-auth/server', () => ({
  requireAdminServer: vi.fn(),
  requireMasterAdminServer: vi.fn(),
  requireTenantPermissionServer: vi.fn(),
}));

import { requireRespondentSession } from './handler';

describe('requireRespondentSession revocation & binding enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('denies immediately when verifyPrivateSessionAccessOrBlock returns 403', async () => {
    readSessionCookieForIdMock.mockResolvedValue({
      id: 'sess_1',
      status: 'in_progress',
      interviewVisibility: 'private',
      expired: false,
    });
    verifyPrivateSessionAccessOrBlockMock.mockResolvedValue(
      err(appError(ERROR_CODES.FORBIDDEN, 'Akses wawancara ini tidak tersedia.', 403)),
    );

    const req = new NextRequest('https://openquestion.my.id/api/sessions/sess_1/answers');
    const res = await requireRespondentSession(req, 'sess_1');

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.FORBIDDEN);
      expect(res.error.status).toBe(403);
    }
  });

  it('allows valid active session when share guard passes', async () => {
    const fakeSession = {
      id: 'sess_1',
      status: 'in_progress',
      interviewVisibility: 'private',
      expired: false,
    };
    readSessionCookieForIdMock.mockResolvedValue(fakeSession);
    verifyPrivateSessionAccessOrBlockMock.mockResolvedValue(ok(undefined));

    const req = new NextRequest('https://openquestion.my.id/api/sessions/sess_1/answers');
    const res = await requireRespondentSession(req, 'sess_1');

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual(fakeSession);
    }
  });
});
