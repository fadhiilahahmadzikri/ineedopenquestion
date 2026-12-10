import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

const requireAdminServerMock = vi.fn();
const listWorkspacesBasicMock = vi.fn();
const listWorkspacesWithStatsMock = vi.fn();
const getArchiveOverviewUseCaseMock = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/admin/webhooks',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/admin-auth/server', () => ({
  requireAdminServer: () => requireAdminServerMock(),
}));

vi.mock('@/entities/workspace/server', () => ({
  listWorkspacesBasic: () => listWorkspacesBasicMock(),
  listWorkspacesWithStats: () => listWorkspacesWithStatsMock(),
}));

vi.mock('@/features/archive-audio/server', () => ({
  getArchiveOverviewUseCase: (...args: unknown[]) => getArchiveOverviewUseCaseMock(...args),
}));

vi.mock('@/entities/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session')>();
  return {
    ...actual,
    useAdminLivePresence: () => ({
      subscribeDbChanges: () => () => {},
    }),
  };
});

vi.mock('@/widgets/admin-shell', () => ({
  AdminBreadcrumbOverride: () => null,
}));

import { WebhookBackupProvider } from '@/features/archive-audio';
import { AdminWebhooksPage } from './AdminWebhooksPage';

function makeOverview(destinations: Array<{ id: string; name: string }> = []) {
  return {
    stats: {
      storedFileCount: 0,
      storedTotalBytes: 0,
      unarchivedCompletedCount: 0,
      unarchivedCompletedBytes: 0,
      unarchivedAbandonedCount: 0,
      unarchivedAbandonedBytes: 0,
      unarchivedInProgressCount: 0,
      unarchivedInProgressBytes: 0,
      archivedStillInStorageCount: 0,
      archivedStillInStorageBytes: 0,
      byProvider: {
        r2: { audioFileCount: 0, audioBytes: 0, selfieFileCount: 0, selfieBytes: 0, totalBytes: 0 },
        supabase: {
          audioFileCount: 0,
          audioBytes: 0,
          selfieFileCount: 0,
          selfieBytes: 0,
          totalBytes: 0,
        },
      },
    },
    dbStats: {
      databaseBytes: 1000,
      quotaBytes: 500_000_000,
      publicSchemaBytes: 500,
      systemOverheadBytes: 500,
      tableSizes: [],
      purgeableBackedUpSessionsCount: 0,
      purgeableBackedUpAnswersCount: 0,
      purgeableBackedUpAudioPathsCount: 0,
      activeLiveSessionsCount: 0,
    },
    destinations: destinations.map((d) => ({
      id: d.id,
      name: d.name,
      platform: 'discord_webhook' as const,
      maskedTarget: 'https://discord.com/api/webhooks/1579…73/****',
      isEnabled: true,
      createdAt: '2026-12-07T00:00:00.000Z',
    })),
    batches: [],
    interviews: [],
    interviewLinks: [],
    pendingCounts: {},
  };
}

describe('AdminWebhooksPage Master Admin Bento & tenant isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('intercepts Master Admin with Bento tenant directory when tenantId is omitted', async () => {
    requireAdminServerMock.mockResolvedValue({
      ok: true,
      value: {
        userId: 'usr_master',
        email: 'master@openquestion.my.id',
        tenantId: 'org_master',
        tenantName: 'Master Workspace',
        isMasterAdmin: true,
      },
    });
    listWorkspacesWithStatsMock.mockResolvedValue([
      {
        id: 'org_lex',
        name: "Lexguard's Organization",
        slug: 'lexguard',
        status: 'active',
        ownerClerkUserId: 'usr_lex',
        isLegacyClaimable: false,
        suspendedAt: null,
        suspendedReason: null,
        createdAt: '2026-12-07T00:00:00.000Z',
        updatedAt: '2026-12-09T00:00:00.000Z',
        interviewCount: 1,
        sessionCount: 5,
        completedSessionCount: 4,
        webhookCount: 3,
        mediaBytes: 2048,
      },
    ]);

    const ui = await AdminWebhooksPage({ searchParams: Promise.resolve({}) });
    render(<TooltipProvider>{ui}</TooltipProvider>);

    expect(
      screen.getByRole('heading', { name: 'Pilih Tenant: Integrasi Webhook' }),
    ).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kelola Integrasi Webhook' })).toHaveAttribute(
      'href',
      '/admin/webhooks?tenantId=org_lex',
    );
    expect(getArchiveOverviewUseCaseMock).not.toHaveBeenCalled();
  });

  it('loads target tenant webhooks and renders MasterScopedHeader when ?tenantId= is provided', async () => {
    requireAdminServerMock.mockResolvedValue({
      ok: true,
      value: {
        userId: 'usr_master',
        email: 'master@openquestion.my.id',
        tenantId: 'org_master',
        tenantName: 'Master Workspace',
        isMasterAdmin: true,
      },
    });
    listWorkspacesBasicMock.mockResolvedValue([
      { id: 'org_lex', name: "Lexguard's Organization", slug: 'lexguard', status: 'active' },
    ]);
    getArchiveOverviewUseCaseMock.mockResolvedValue(
      makeOverview([{ id: 'dest-1', name: 'Backup' }]),
    );

    const ui = await AdminWebhooksPage({ searchParams: Promise.resolve({ tenantId: 'org_lex' }) });
    render(
      <TooltipProvider>
        <WebhookBackupProvider>{ui}</WebhookBackupProvider>
      </TooltipProvider>,
    );

    expect(getArchiveOverviewUseCaseMock).toHaveBeenCalledWith('org_lex', 'org_lex');
    expect(
      screen.getByRole('heading', { name: "Lexguard's Organization" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pilih Tenant Lain' })).toHaveAttribute(
      'href',
      '/admin/webhooks',
    );
    expect(screen.getByText('Backup')).toBeInTheDocument();
  });

  it('locks regular Tenant Admin to their own tenantId even if ?tenantId= tampering is supplied', async () => {
    requireAdminServerMock.mockResolvedValue({
      ok: true,
      value: {
        userId: 'usr_tenant',
        email: 'tenant@example.com',
        tenantId: 'org_alpha',
        tenantName: 'Tenant Alpha',
        isMasterAdmin: false,
      },
    });
    getArchiveOverviewUseCaseMock.mockResolvedValue(makeOverview([]));

    const ui = await AdminWebhooksPage({
      searchParams: Promise.resolve({ tenantId: 'org_lex' }),
    });
    render(
      <TooltipProvider>
        <WebhookBackupProvider>{ui}</WebhookBackupProvider>
      </TooltipProvider>,
    );

    expect(getArchiveOverviewUseCaseMock).toHaveBeenCalledWith('org_alpha', 'org_alpha');
    expect(screen.getByRole('heading', { name: 'Integrasi Webhook' })).toBeInTheDocument();
    expect(listWorkspacesWithStatsMock).not.toHaveBeenCalled();
  });
});
