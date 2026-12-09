import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES, appError } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const requireTenantPermissionRouteMock = vi.fn();
const parseJsonBodyMock = vi.fn();
const listSharesMock = vi.fn();
const inviteSharesMock = vi.fn();
const revokeSharesMock = vi.fn();
const resendShareMock = vi.fn();
const updateVisibilityMock = vi.fn();

vi.mock('../_lib/handler', () => ({
  getRequestId: () => 'req_share_1',
  parseUuidParam: (raw: string) => (raw === 'bad-id' ? null : raw),
  parseJsonBody: (...args: unknown[]) => parseJsonBodyMock(...args),
  problemResponse: (e: { code: string; message: string; status: number }) =>
    new Response(JSON.stringify({ error: e }), { status: e.status }),
  requireTenantPermissionRoute: (...args: unknown[]) => requireTenantPermissionRouteMock(...args),
}));

vi.mock('@/features/share-interview/server', () => ({
  listInterviewSharesForAdminUseCase: (...args: unknown[]) => listSharesMock(...args),
  inviteInterviewSharesUseCase: (...args: unknown[]) => inviteSharesMock(...args),
  revokeInterviewSharesUseCase: (...args: unknown[]) => revokeSharesMock(...args),
  resendInterviewShareUseCase: (...args: unknown[]) => resendShareMock(...args),
  updateInterviewVisibilityUseCase: (...args: unknown[]) => updateVisibilityMock(...args),
}));

import {
  adminInviteInterviewSharesHandler,
  adminResendInterviewShareHandler,
  adminUpdateInterviewVisibilityHandler,
} from './interview-shares';

describe('admin interview-shares HTTP handlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({
        userId: 'usr_owner',
        tenantId: 'org_1',
        verifiedEmails: ['owner@klinik.id'],
        isMasterAdmin: false,
      }),
    );
  });

  it('returns uniform 404 for non-owners when updating visibility', async () => {
    parseJsonBodyMock.mockResolvedValueOnce(ok({ visibility: 'private' }));
    updateVisibilityMock.mockResolvedValueOnce(
      err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404)),
    );

    const req = new NextRequest('https://openquestion.my.id/api/admin/interviews/int_x/visibility', {
      method: 'PATCH',
    });
    const res = await adminUpdateInterviewVisibilityHandler(req, {
      params: Promise.resolve({ interviewId: 'int_x' }),
    });

    expect(res.status).toBe(404);
    expect(updateVisibilityMock).toHaveBeenCalledWith('org_1', 'usr_owner', 'int_x', 'private');
  });

  it('returns uniform 201 response without leaking account existence on invite', async () => {
    parseJsonBodyMock.mockResolvedValueOnce(
      ok({ emails: ['baru@klinik.id', 'lama@klinik.id'] }),
    );
    inviteSharesMock.mockResolvedValueOnce(
      ok({
        invited: [
          { id: 's1', email: 'baru@klinik.id', status: 'invited' },
          { id: 's2', email: 'lama@klinik.id', status: 'invited' },
        ],
      }),
    );

    const req = new NextRequest('https://openquestion.my.id/api/admin/interviews/int_1/shares', {
      method: 'POST',
    });
    const res = await adminInviteInterviewSharesHandler(req, {
      params: Promise.resolve({ interviewId: 'int_1' }),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as { invited: Array<{ status: string }> };
    expect(body.invited.map((item) => item.status)).toEqual(['invited', 'invited']);
  });

  it('forwards resend 429 cooldown error cleanly', async () => {
    resendShareMock.mockResolvedValueOnce(
      err(appError(ERROR_CODES.RATE_LIMITED, 'Cooldown 1 jam belum berakhir.', 429)),
    );

    const req = new NextRequest(
      'https://openquestion.my.id/api/admin/interviews/int_1/shares/s1/resend',
      { method: 'POST' },
    );
    const res = await adminResendInterviewShareHandler(req, {
      params: Promise.resolve({ interviewId: 'int_1', shareId: 's1' }),
    });

    expect(res.status).toBe(429);
  });
});
