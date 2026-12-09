import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const requireAdminServerMock = vi.fn();
const resolveAdminReadTenantScopeMock = vi.fn();
const listWorkspacesBasicMock = vi.fn();
const listWorkspacesWithStatsMock = vi.fn();
const listInterviewsForAdminMock = vi.fn();
const listSessionsForAdminMock = vi.fn();
const serializeAdminSessionListMock = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/admin/sessions',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/admin-auth/server', () => ({
  requireAdminServer: () => requireAdminServerMock(),
  resolveAdminReadTenantScope: (...args: unknown[]) => resolveAdminReadTenantScopeMock(...args),
}));

vi.mock('@/entities/workspace/server', () => ({
  listWorkspacesBasic: () => listWorkspacesBasicMock(),
  listWorkspacesWithStats: () => listWorkspacesWithStatsMock(),
}));

vi.mock('@/entities/interview/server', () => ({
  listInterviewsForAdmin: (...args: unknown[]) => listInterviewsForAdminMock(...args),
}));

vi.mock('@/entities/session/server', () => ({
  listSessionsForAdmin: (...args: unknown[]) => listSessionsForAdminMock(...args),
}));

vi.mock('@/features/export-responses/server', () => ({
  serializeAdminSessionList: (...args: unknown[]) => serializeAdminSessionListMock(...args),
}));

vi.mock('@/features/export-responses', async () => {
  const actual = await vi.importActual<typeof import('@/features/export-responses')>(
    '@/features/export-responses',
  );
  return {
    ...actual,
    ExportResponsesPopover: () => null,
  };
});

vi.mock('@/widgets/admin-shell', () => ({
  AdminBreadcrumbOverride: () => null,
}));

import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminSessionsPage } from './AdminSessionsPage';

describe('AdminSessionsPage Master Admin Bento interception', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('intercepts Master Admin with 3-col tenant bento grid when tenantId is omitted', async () => {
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
        id: 'org_b',
        name: 'Tenant Beta',
        slug: 'tenant-beta',
        status: 'active',
        ownerClerkUserId: 'usr_b',
        isLegacyClaimable: false,
        suspendedAt: null,
        suspendedReason: null,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-08T00:00:00.000Z',
        interviewCount: 2,
        sessionCount: 11,
        completedSessionCount: 8,
        webhookCount: 1,
        mediaBytes: 4096,
      },
    ]);

    const ui = await AdminSessionsPage({ searchParams: Promise.resolve({}) });
    render(<TooltipProvider>{ui}</TooltipProvider>);

    expect(screen.getByRole('heading', { name: 'Pilih Tenant: Jawaban Masuk' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lihat Jawaban Masuk' })).toHaveAttribute(
      'href',
      '/admin/sessions?tenantId=org_b',
    );
    expect(listSessionsForAdminMock).not.toHaveBeenCalled();
  });

  it('renders scoped sessions view and Pilih Tenant Lain link when ?tenantId= is provided', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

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
    resolveAdminReadTenantScopeMock.mockReturnValue('org_b');
    listWorkspacesBasicMock.mockResolvedValue([
      { id: 'org_b', name: 'Tenant Beta', slug: 'tenant-beta', status: 'active' },
    ]);
    listInterviewsForAdminMock.mockResolvedValue([]);
    listSessionsForAdminMock.mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 1 });
    serializeAdminSessionListMock.mockReturnValue({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });

    const ui = await AdminSessionsPage({ searchParams: Promise.resolve({ tenantId: 'org_b' }) });
    render(
      <QueryClientProvider client={client}>
        <TooltipProvider>{ui}</TooltipProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Tenant Beta' })).toBeInTheDocument();
    expect(screen.queryByText(/Dengarkan rekaman suara/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pilih Tenant Lain' })).toHaveAttribute(
      'href',
      '/admin/sessions',
    );
  });

  it('renders sessions table directly for regular Tenant Admin without Bento interception', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    requireAdminServerMock.mockResolvedValue({
      ok: true,
      value: {
        userId: 'usr_tenant',
        email: 'tenant@example.com',
        tenantId: 'org_a',
        tenantName: 'Tenant Alpha',
        isMasterAdmin: false,
      },
    });
    resolveAdminReadTenantScopeMock.mockReturnValue('org_a');
    listInterviewsForAdminMock.mockResolvedValue([]);
    listSessionsForAdminMock.mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 1 });
    serializeAdminSessionListMock.mockReturnValue({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });

    const ui = await AdminSessionsPage({ searchParams: Promise.resolve({}) });
    render(
      <QueryClientProvider client={client}>
        <TooltipProvider>{ui}</TooltipProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Jawaban Masuk' })).toBeInTheDocument();
    expect(listWorkspacesWithStatsMock).not.toHaveBeenCalled();
  });
});
