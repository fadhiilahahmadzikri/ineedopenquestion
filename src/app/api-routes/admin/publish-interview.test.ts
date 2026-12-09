import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const requireTenantPermissionRouteMock = vi.fn();
const parseJsonBodyMock = vi.fn();
const publishInterviewUseCaseMock = vi.fn();
const replaceInterviewDestinationsUseCaseMock = vi.fn();

vi.mock('../_lib/handler', () => ({
  getRequestId: () => 'req_1',
  parseJsonBody: (...args: unknown[]) => parseJsonBodyMock(...args),
  problemResponse: (err: { status: number; message: string }) =>
    new Response(JSON.stringify(err), { status: err.status }),
  requireTenantPermissionRoute: (...args: unknown[]) => requireTenantPermissionRouteMock(...args),
}));

vi.mock('@/features/import-interview/server', () => ({
  publishInterviewUseCase: (...args: unknown[]) => publishInterviewUseCaseMock(...args),
}));

vi.mock('@/features/archive-audio/server', () => ({
  replaceInterviewDestinationsUseCase: (...args: unknown[]) =>
    replaceInterviewDestinationsUseCaseMock(...args),
}));

import { adminPublishInterviewHandler } from './publish-interview';

describe('adminPublishInterviewHandler cross-tenant destination ownership', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('replaces webhook destinations under target interview tenantId, never master admin tenantId', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({
        userId: 'user_master',
        tenantId: 'org_master',
        isMasterAdmin: true,
      }),
    );
    parseJsonBodyMock.mockResolvedValue(
      ok({
        interviewId: '11111111-1111-4111-8111-111111111111',
        definition: { slug: 'tenant-slug' },
        destinationIds: ['22222222-2222-4222-8222-222222222222'],
      }),
    );
    publishInterviewUseCaseMock.mockResolvedValue(
      ok({
        interviewId: '11111111-1111-4111-8111-111111111111',
        slug: 'tenant-slug',
        tenantId: 'org_tenant_b',
      }),
    );
    replaceInterviewDestinationsUseCaseMock.mockResolvedValue(
      ok(['22222222-2222-4222-8222-222222222222']),
    );

    const req = new NextRequest('https://openquestion.my.id/api/admin/publish', {
      method: 'POST',
    });
    const res = await adminPublishInterviewHandler(req);

    expect(res.status).toBe(200);
    expect(replaceInterviewDestinationsUseCaseMock).toHaveBeenCalledWith(
      'org_tenant_b',
      '11111111-1111-4111-8111-111111111111',
      ['22222222-2222-4222-8222-222222222222'],
    );
  });
});
