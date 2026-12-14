import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MaskedSttConnector, TenantSttConnectorsOverview } from '@/shared/lib/stt';
import { TooltipProvider } from '@/shared/ui/tooltip';

const requireAdminServerMock = vi.fn();
const listWorkspacesBasicMock = vi.fn();
const listWorkspacesWithStatsMock = vi.fn();
const getArchiveOverviewUseCaseMock = vi.fn();
const getSttConnectorsOverviewUseCaseMock = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/admin/connectors',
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

vi.mock('@/shared/lib/stt/index.server', () => ({
  listTenantSttOverview: (...args: unknown[]) => getSttConnectorsOverviewUseCaseMock(...args),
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
import { AdminConnectorsPage } from './AdminConnectorsPage';

function makeBackupOverview(destinations: Array<{ id: string; name: string }> = []) {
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

function makeConnector(id: string, name: string): MaskedSttConnector {
  return {
    id,
    tenantId: 'org_alpha',
    provider: 'groq',
    name,
    maskedKey: `gsk_••••${id.slice(-4)}`,
    isEnabled: true,
    priority: 0,
    health: 'ready',
    cooldownUntil: null,
    quotaExhaustedUntil: null,
    invalidKeyReason: null,
    lastErrorMessage: null,
    lastUsedAt: null,
    usageCount: 3,
    createdAt: '2026-12-07T00:00:00.000Z',
    updatedAt: '2026-12-07T00:00:00.000Z',
  };
}

function makeSttOverview(connectors: MaskedSttConnector[]): TenantSttConnectorsOverview {
  return {
    tenantId: 'org_alpha',
    roundRobinEnabled: false,
    showRoundRobinToggle: connectors.length >= 2,
    connections: connectors,
    activeCount: connectors.filter((c) => c.isEnabled).length,
    healthyCount: connectors.filter((c) => c.health === 'ready').length,
  };
}

describe('AdminConnectorsPage Bento directory, tenant isolation & conditional Round Robin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('intercepts Master Admin with Bento directory when tenantId is omitted', async () => {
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

    const ui = await AdminConnectorsPage({ searchParams: Promise.resolve({}) });
    render(<TooltipProvider>{ui}</TooltipProvider>);

    expect(screen.getByRole('heading', { name: 'Pilih Tenant: Konektor' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kelola Konektor' })).toHaveAttribute(
      'href',
      '/admin/connectors?tenantId=org_lex',
    );
    expect(getArchiveOverviewUseCaseMock).not.toHaveBeenCalled();
    expect(getSttConnectorsOverviewUseCaseMock).not.toHaveBeenCalled();
  });

  it('hides Round Robin switch when only one Groq key exists and shows Backup + Transkrip sections', async () => {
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
      makeBackupOverview([{ id: 'dest-1', name: 'Discord Riset' }]),
    );
    getSttConnectorsOverviewUseCaseMock.mockResolvedValue(
      makeSttOverview([makeConnector('conn-1111', 'Groq Utama')]),
    );

    const ui = await AdminConnectorsPage({ searchParams: Promise.resolve({ tenantId: 'org_lex' }) });
    render(
      <TooltipProvider>
        <WebhookBackupProvider>{ui}</WebhookBackupProvider>
      </TooltipProvider>,
    );

    expect(getArchiveOverviewUseCaseMock).toHaveBeenCalledWith('org_lex', 'org_lex');
    expect(getSttConnectorsOverviewUseCaseMock).toHaveBeenCalledWith('org_lex');
    expect(screen.getByRole('heading', { name: "Lexguard's Organization" })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Backup' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Transkrip' })).toBeInTheDocument();
    expect(screen.getByText('Groq Utama')).toBeInTheDocument();
    expect(
      screen.queryByRole('switch', { name: 'Aktifkan rotasi Round Robin untuk API key Groq' }),
    ).not.toBeInTheDocument();
  });

  it('locks regular Tenant Admin to own tenantId and reveals Round Robin toggle when 2+ Groq keys exist', async () => {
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
    getArchiveOverviewUseCaseMock.mockResolvedValue(makeBackupOverview([]));
    getSttConnectorsOverviewUseCaseMock.mockResolvedValue(
      makeSttOverview([
        makeConnector('conn-1111', 'Groq Key #1'),
        makeConnector('conn-2222', 'Groq Key #2'),
      ]),
    );

    const ui = await AdminConnectorsPage({
      searchParams: Promise.resolve({ tenantId: 'org_lex' }),
    });
    render(
      <TooltipProvider>
        <WebhookBackupProvider>{ui}</WebhookBackupProvider>
      </TooltipProvider>,
    );

    expect(getArchiveOverviewUseCaseMock).toHaveBeenCalledWith('org_alpha', 'org_alpha');
    expect(getSttConnectorsOverviewUseCaseMock).toHaveBeenCalledWith('org_alpha');
    expect(screen.getByRole('heading', { name: 'Konektor' })).toBeInTheDocument();
    expect(
      screen.getByRole('switch', { name: 'Aktifkan rotasi Round Robin untuk API key Groq' }),
    ).toBeInTheDocument();
    expect(listWorkspacesWithStatsMock).not.toHaveBeenCalled();
  });
});
