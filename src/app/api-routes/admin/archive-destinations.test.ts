const { afterMock } = vi.hoisted(() => ({
  afterMock: vi.fn((callback: () => void | Promise<void>) => {
    void callback();
  }),
}));

vi.mock('next/server', async () => {
  const actual = await vi.importActual<typeof import('next/server')>('next/server');
  return {
    ...actual,
    after: afterMock,
  };
});

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const requireTenantPermissionRouteMock = vi.fn();
const parseJsonBodyMock = vi.fn();
const resolveAdminTargetTenantIdMock = vi.fn();
const getArchiveOverviewUseCaseMock = vi.fn();
const createDestinationUseCaseMock = vi.fn();
const updateDestinationEnabledUseCaseMock = vi.fn();
const updateDestinationDetailsUseCaseMock = vi.fn();
const deleteDestinationUseCaseMock = vi.fn();
const testDestinationConnectionUseCaseMock = vi.fn();
const resolveDestinationsOwnerTenantIdMock = vi.fn();
const runAudioArchiveBatchUseCaseMock = vi.fn();
const prepareArchiveBatchRunUseCaseMock = vi.fn();
const executePreparedArchiveBatchMock = vi.fn();

vi.mock('../_lib/handler', () => ({
  getRequestId: () => 'req_1',
  parseJsonBody: (...args: unknown[]) => parseJsonBodyMock(...args),
  parseUuidParam: (val: string) => val,
  problemResponse: (err: { status: number; message: string }) =>
    new Response(JSON.stringify(err), { status: err.status }),
  requireTenantPermissionRoute: (...args: unknown[]) =>
    requireTenantPermissionRouteMock(...args),
  resolveAdminTargetTenantId: (...args: unknown[]) => resolveAdminTargetTenantIdMock(...args),
}));

vi.mock('@/features/admin-auth/server', () => ({
  resolveAdminReadTenantScope: (
    admin: { tenantId: string; isMasterAdmin: boolean },
    requested?: string | null,
  ) => {
    if (!admin.isMasterAdmin) return admin.tenantId;
    const t = requested?.trim();
    return !t || t === 'all' ? undefined : t;
  },
}));

vi.mock('@/features/archive-audio/server', () => ({
  createDestinationSchema: {},
  updateDestinationSchema: {},
  runArchiveBatchSchema: {},
  purgeBackedUpSessionsSchema: {},
  purgeArchiveMediaSchema: {},
  getArchiveOverviewUseCase: (...args: unknown[]) => getArchiveOverviewUseCaseMock(...args),
  createDestinationUseCase: (...args: unknown[]) => createDestinationUseCaseMock(...args),
  updateDestinationEnabledUseCase: (...args: unknown[]) =>
    updateDestinationEnabledUseCaseMock(...args),
  updateDestinationDetailsUseCase: (...args: unknown[]) =>
    updateDestinationDetailsUseCaseMock(...args),
  deleteDestinationUseCase: (...args: unknown[]) => deleteDestinationUseCaseMock(...args),
  testDestinationConnectionUseCase: (...args: unknown[]) =>
    testDestinationConnectionUseCaseMock(...args),
  resolveDestinationsOwnerTenantId: (...args: unknown[]) =>
    resolveDestinationsOwnerTenantIdMock(...args),
  runAudioArchiveBatchUseCase: (...args: unknown[]) => runAudioArchiveBatchUseCaseMock(...args),
  prepareArchiveBatchRunUseCase: (...args: unknown[]) =>
    prepareArchiveBatchRunUseCaseMock(...args),
  executePreparedArchiveBatch: (...args: unknown[]) => executePreparedArchiveBatchMock(...args),
  purgeAlreadyArchivedStorageUseCase: vi.fn(),
  purgeBackedUpSessionsUseCase: vi.fn(),
  purgeProviderMediaCategoryUseCase: vi.fn(),
}));

import { adminArchiveRunBatchHandler } from './archive-batches';
import {
  adminArchiveCreateDestinationHandler,
  adminArchiveDeleteDestinationHandler,
  adminArchiveTestDestinationHandler,
  adminArchiveUpdateDestinationHandler,
} from './archive-destinations';
import { adminArchiveOverviewHandler } from './archive-overview';

describe('Master Admin cross-tenant webhook archive API scoping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes scoped ?tenantId to both read and destinations lookups in overview handler', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_master', tenantId: 'org_master', isMasterAdmin: true }),
    );
    getArchiveOverviewUseCaseMock.mockResolvedValue({ destinations: [] });

    const req = new NextRequest(
      'https://openquestion.my.id/api/admin/archive/overview?tenantId=org_lex',
    );
    const res = await adminArchiveOverviewHandler(req);

    expect(res.status).toBe(200);
    expect(getArchiveOverviewUseCaseMock).toHaveBeenCalledWith('org_lex', 'org_lex');
  });

  it('creates new destinations under validated target tenantId for Master Admin', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_master', tenantId: 'org_master', isMasterAdmin: true }),
    );
    parseJsonBodyMock.mockResolvedValue(
      ok({ platform: 'discord_webhook', name: 'Backup', webhookUrl: 'https://discord.com/api/webhooks/1/a' }),
    );
    resolveAdminTargetTenantIdMock.mockResolvedValue(ok('org_lex'));
    createDestinationUseCaseMock.mockResolvedValue(
      ok({ id: 'dest_1', name: 'Backup', platform: 'discord_webhook', maskedTarget: '...', isEnabled: true, createdAt: '2026-12-10T00:00:00Z' }),
    );

    const req = new NextRequest(
      'https://openquestion.my.id/api/admin/archive/destinations?tenantId=org_lex',
      { method: 'POST' },
    );
    const res = await adminArchiveCreateDestinationHandler(req);

    expect(res.status).toBe(201);
    expect(resolveAdminTargetTenantIdMock).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'org_master', isMasterAdmin: true }),
      'org_lex',
    );
    expect(createDestinationUseCaseMock).toHaveBeenCalledWith(
      'org_lex',
      'usr_master',
      expect.objectContaining({ name: 'Backup' }),
    );
  });

  it('isolates toggle, test, and delete actions to admin.tenantId for non-Master Admin and opens scope for Master Admin', async () => {
    const ctx = {
      params: Promise.resolve({ destinationId: '11111111-1111-4111-8111-111111111111' }),
    };

    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_tenant', tenantId: 'org_alpha', isMasterAdmin: false }),
    );
    parseJsonBodyMock.mockResolvedValue(ok({ isEnabled: false }));
    updateDestinationEnabledUseCaseMock.mockResolvedValue(ok({ id: '1' }));
    testDestinationConnectionUseCaseMock.mockResolvedValue(ok(undefined));
    deleteDestinationUseCaseMock.mockResolvedValue(ok(undefined));

    await adminArchiveUpdateDestinationHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/destinations/1', {
        method: 'PATCH',
      }),
      ctx,
    );
    await adminArchiveTestDestinationHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/destinations/1/test', {
        method: 'POST',
      }),
      ctx,
    );
    await adminArchiveDeleteDestinationHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/destinations/1', {
        method: 'DELETE',
      }),
      ctx,
    );

    expect(updateDestinationEnabledUseCaseMock).toHaveBeenCalledWith('org_alpha', expect.any(String), false);
    expect(testDestinationConnectionUseCaseMock).toHaveBeenCalledWith('org_alpha', expect.any(String));
    expect(deleteDestinationUseCaseMock).toHaveBeenCalledWith('org_alpha', expect.any(String));

    vi.clearAllMocks();
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_master', tenantId: 'org_master', isMasterAdmin: true }),
    );
    parseJsonBodyMock.mockResolvedValue(ok({ isEnabled: true }));
    updateDestinationEnabledUseCaseMock.mockResolvedValue(ok({ id: '1' }));
    testDestinationConnectionUseCaseMock.mockResolvedValue(ok(undefined));
    deleteDestinationUseCaseMock.mockResolvedValue(ok(undefined));

    await adminArchiveUpdateDestinationHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/destinations/1', {
        method: 'PATCH',
      }),
      ctx,
    );
    await adminArchiveTestDestinationHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/destinations/1/test', {
        method: 'POST',
      }),
      ctx,
    );
    await adminArchiveDeleteDestinationHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/destinations/1', {
        method: 'DELETE',
      }),
      ctx,
    );

    expect(updateDestinationEnabledUseCaseMock).toHaveBeenCalledWith(undefined, expect.any(String), true);
    expect(testDestinationConnectionUseCaseMock).toHaveBeenCalledWith(undefined, expect.any(String));
    expect(deleteDestinationUseCaseMock).toHaveBeenCalledWith(undefined, expect.any(String));
  });

  it('routes non-toggle PATCH payloads to updateDestinationDetailsUseCase with tenant scope', async () => {
    const ctx = {
      params: Promise.resolve({ destinationId: '11111111-1111-4111-8111-111111111111' }),
    };

    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_tenant', tenantId: 'org_alpha', isMasterAdmin: false }),
    );
    parseJsonBodyMock.mockResolvedValue(
      ok({
        name: 'Telegram Utama',
        chatId: '-100999',
        interviewIds: ['22222222-2222-4222-8222-222222222222'],
      }),
    );
    updateDestinationDetailsUseCaseMock.mockResolvedValue(
      ok({ id: '11111111-1111-4111-8111-111111111111', name: 'Telegram Utama' }),
    );

    const res = await adminArchiveUpdateDestinationHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/destinations/1', {
        method: 'PATCH',
      }),
      ctx,
    );

    expect(res.status).toBe(200);
    expect(updateDestinationEnabledUseCaseMock).not.toHaveBeenCalled();
    expect(updateDestinationDetailsUseCaseMock).toHaveBeenCalledWith(
      'org_alpha',
      '11111111-1111-4111-8111-111111111111',
      {
        name: 'Telegram Utama',
        chatId: '-100999',
        interviewIds: ['22222222-2222-4222-8222-222222222222'],
      },
    );
  });

  it('resolves destination owner tenantId before running archive batches for Master Admin', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_master', tenantId: 'org_master', isMasterAdmin: true }),
    );
    parseJsonBodyMock.mockResolvedValue(
      ok({ destinationIds: ['22222222-2222-4222-8222-222222222222'], deleteAfterSend: false }),
    );
    resolveDestinationsOwnerTenantIdMock.mockResolvedValue(ok('org_lex'));
    runAudioArchiveBatchUseCaseMock.mockResolvedValue(ok({ batchId: 'b1' }));

    const res = await adminArchiveRunBatchHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/batches', { method: 'POST' }),
    );

    expect(res.status).toBe(200);
    expect(runAudioArchiveBatchUseCaseMock).toHaveBeenCalledWith(
      'org_lex',
      'usr_master',
      expect.objectContaining({ destinationIds: ['22222222-2222-4222-8222-222222222222'] }),
    );
  });

  it('queues background archive batches via after() and responds 202 immediately when async is true', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_master', tenantId: 'org_master', isMasterAdmin: true }),
    );
    parseJsonBodyMock.mockResolvedValue(
      ok({
        destinationIds: ['22222222-2222-4222-8222-222222222222'],
        deleteAfterSend: false,
        async: true,
      }),
    );
    resolveDestinationsOwnerTenantIdMock.mockResolvedValue(ok('org_lex'));
    const preparedStub = { batchRow: { id: 'b-async-1' } };
    prepareArchiveBatchRunUseCaseMock.mockResolvedValue(
      ok({
        batch: {
          id: 'b-async-1',
          interviewId: null,
          destinationIds: ['22222222-2222-4222-8222-222222222222'],
          status: 'sending',
          fileCount: 3,
          totalAudioBytes: 4096,
          zipPartCount: 0,
          deletedFromStorage: false,
          errorMessage: null,
          currentStage: 'selecting_candidates',
          milestones: [],
          createdAt: '2026-12-15T00:00:00.000Z',
          completedAt: null,
        },
        initialRunResult: {
          batchId: 'b-async-1',
          archivedCount: 0,
          deletedCount: 0,
          freedBytes: 0,
          partsSent: 0,
          missingFromStorageCount: 0,
          remainingFiles: 0,
          remainingBytes: 0,
        },
        prepared: preparedStub,
      }),
    );
    executePreparedArchiveBatchMock.mockResolvedValue(ok({ batchId: 'b-async-1' }));

    const res = await adminArchiveRunBatchHandler(
      new NextRequest('https://openquestion.my.id/api/admin/archive/batches', { method: 'POST' }),
    );
    const body = (await res.json()) as { queued: boolean; batch: { id: string; status: string } };

    expect(res.status).toBe(202);
    expect(body.queued).toBe(true);
    expect(body.batch).toMatchObject({ id: 'b-async-1', status: 'sending' });
    expect(afterMock).toHaveBeenCalledTimes(1);
    expect(executePreparedArchiveBatchMock).toHaveBeenCalledWith(preparedStub);
  });
});
