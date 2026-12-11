import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const requireAdminRouteMock = vi.fn();
const resolveAdminReadTenantScopeMock = vi.fn();
const countArchivedInterviewsForAdminMock = vi.fn();

vi.mock('../_lib/handler', () => ({
  getRequestId: () => 'req_archived_count',
  problemResponse: (error: { status: number; code: string; message: string }) =>
    new Response(JSON.stringify({ error }), { status: error.status }),
  requireAdminRoute: (...args: unknown[]) => requireAdminRouteMock(...args),
}));

vi.mock('@/features/admin-auth/server', () => ({
  resolveAdminReadTenantScope: (...args: unknown[]) => resolveAdminReadTenantScopeMock(...args),
}));

vi.mock('@/entities/interview/server', () => ({
  countArchivedInterviewsForAdmin: (...args: unknown[]) =>
    countArchivedInterviewsForAdminMock(...args),
}));

import { adminArchivedInterviewsCountHandler } from './interviews-archived-count';

describe('adminArchivedInterviewsCountHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests via requireAdminRoute', async () => {
    requireAdminRouteMock.mockResolvedValue(
      err(appError(ERROR_CODES.UNAUTHORIZED, 'Silakan masuk terlebih dahulu.', 401)),
    );

    const req = new NextRequest('https://openquestion.my.id/api/admin/interviews/archived-count');
    const res = await adminArchivedInterviewsCountHandler(req);

    expect(res.status).toBe(401);
    expect(countArchivedInterviewsForAdminMock).not.toHaveBeenCalled();
  });

  it('resolves tenant scope strictly, queries with 99 cap, and returns no-store capped response', async () => {
    const admin = { userId: 'user_a', tenantId: 'org_a', isMasterAdmin: false };
    requireAdminRouteMock.mockResolvedValue(ok(admin));
    resolveAdminReadTenantScopeMock.mockReturnValue('org_a');
    countArchivedInterviewsForAdminMock.mockResolvedValue(100);

    const req = new NextRequest(
      'https://openquestion.my.id/api/admin/interviews/archived-count?tenantId=org_other',
    );
    const res = await adminArchivedInterviewsCountHandler(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(resolveAdminReadTenantScopeMock).toHaveBeenCalledWith(admin, 'org_other');
    expect(countArchivedInterviewsForAdminMock).toHaveBeenCalledWith('org_a', { maxCount: 99 });

    const body = await res.json();
    expect(body).toEqual({
      count: 100,
      displayCount: '99+',
      maxCount: 99,
      isCapped: true,
    });
  });

  it('supports Master Admin cross-tenant query when scoped to all', async () => {
    const master = { userId: 'user_master', tenantId: 'org_master', isMasterAdmin: true };
    requireAdminRouteMock.mockResolvedValue(ok(master));
    resolveAdminReadTenantScopeMock.mockReturnValue(undefined);
    countArchivedInterviewsForAdminMock.mockResolvedValue(4);

    const req = new NextRequest(
      'https://openquestion.my.id/api/admin/interviews/archived-count?tenantId=all',
    );
    const res = await adminArchivedInterviewsCountHandler(req);

    expect(res.status).toBe(200);
    expect(countArchivedInterviewsForAdminMock).toHaveBeenCalledWith(undefined, { maxCount: 99 });
    expect(await res.json()).toEqual({
      count: 4,
      displayCount: '4',
      maxCount: 99,
      isCapped: false,
    });
  });
});
