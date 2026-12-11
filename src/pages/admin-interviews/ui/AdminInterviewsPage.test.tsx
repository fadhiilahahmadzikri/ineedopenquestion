import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const routerReplaceMock = vi.fn();
const requireAdminServerMock = vi.fn();
const resolveAdminReadTenantScopeMock = vi.fn();
const listWorkspacesBasicMock = vi.fn();
const listWorkspacesWithStatsMock = vi.fn();
const listInterviewsForAdminMock = vi.fn();
const countArchivedInterviewsForAdminMock = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ replace: routerReplaceMock, push: vi.fn() }),
  usePathname: () => '/admin',
  useSearchParams: () => new URLSearchParams('tenantId=org_b&q=klinik'),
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
  countArchivedInterviewsForAdmin: (...args: unknown[]) =>
    countArchivedInterviewsForAdminMock(...args),
}));

vi.mock('@/widgets/admin-shell', () => ({
  AdminBreadcrumbOverride: () => null,
}));

vi.mock('@/features/import-interview', async () => {
  const actual = await vi.importActual<typeof import('@/features/import-interview')>(
    '@/features/import-interview',
  );
  return {
    ...actual,
    InterviewRowActions: ({ title }: { title: string }) => <button type="button">{title}</button>,
  };
});

import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminInterviewsFilterBar } from './AdminInterviewsFilterBar';
import { AdminInterviewsPage } from './AdminInterviewsPage';

function renderWithProviders(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>{ui}</TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('AdminInterviewsPage Master Admin Bento interception, Archive folder grid & filter reset', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    countArchivedInterviewsForAdminMock.mockResolvedValue(0);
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
        sessionCount: 5,
        completedSessionCount: 4,
        webhookCount: 1,
        mediaBytes: 1024,
      },
    ]);

    const ui = await AdminInterviewsPage({ searchParams: Promise.resolve({}) });
    renderWithProviders(ui);

    expect(screen.getByRole('heading', { name: 'Pilih Tenant: Daftar Wawancara' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buka Daftar Wawancara' })).toHaveAttribute(
      'href',
      '/admin?tenantId=org_b',
    );
    expect(listInterviewsForAdminMock).not.toHaveBeenCalled();

    expect(screen.getByRole('link', { name: 'Buat Wawancara Baru' })).toHaveAttribute(
      'href',
      '/admin/interviews/new',
    );
    expect(screen.getByRole('link', { name: 'Buat Workspace Flowchart' })).toHaveAttribute(
      'href',
      '/admin/interviews/new?mode=flowchart',
    );
    expect(screen.getByRole('link', { name: 'Kelola Link Sosmed' })).toHaveAttribute(
      'href',
      '/admin/socials',
    );
    expect(screen.queryByRole('link', { name: /Arsip Wawancara/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Menu daftar wawancara' })).not.toBeInTheDocument();
  });

  it('renders scoped interview list and back navigation when Master Admin selects a tenantId', async () => {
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

    const ui = await AdminInterviewsPage({
      searchParams: Promise.resolve({ tenantId: 'org_b', q: 'klinik' }),
    });
    renderWithProviders(ui);

    expect(screen.getByRole('heading', { name: 'Tenant Beta' })).toBeInTheDocument();
    expect(screen.queryByText(/Mode Master Admin/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pilih Tenant Lain' })).toHaveAttribute('href', '/admin');
    expect(screen.getByRole('link', { name: 'Tampilkan Semua' })).toHaveAttribute(
      'href',
      '/admin?tenantId=org_b',
    );
  });

  it('does not intercept regular Tenant Admin when tenantId is omitted', async () => {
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

    const ui = await AdminInterviewsPage({ searchParams: Promise.resolve({}) });
    renderWithProviders(ui);

    expect(screen.getByRole('heading', { name: 'Daftar Wawancara' })).toBeInTheDocument();
    expect(listWorkspacesWithStatsMock).not.toHaveBeenCalled();
  });

  it('keeps archive access in top-right Archive toolbar button without orphaned bottom folder, and renders archived folder cards inside ?status=archived', async () => {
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
    countArchivedInterviewsForAdminMock.mockResolvedValueOnce(2);
    listInterviewsForAdminMock.mockResolvedValueOnce([]);

    const uiActive = await AdminInterviewsPage({ searchParams: Promise.resolve({}) });
    const { container, unmount } = renderWithProviders(uiActive);

    expect(listInterviewsForAdminMock).toHaveBeenCalledWith('org_a', {
      query: undefined,
      status: undefined,
      excludeArchived: true,
      visibility: undefined,
    });
    expect(screen.getByRole('link', { name: 'Arsip Wawancara (2)' })).toHaveAttribute(
      'href',
      '/admin?status=archived',
    );
    expect(container.querySelector('[data-slot="counter-badge"]')).toHaveTextContent('2');
    expect(screen.getByText('Belum ada wawancara aktif')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Folder Arsip Wawancara' })).not.toBeInTheDocument();
    unmount();

    countArchivedInterviewsForAdminMock.mockResolvedValueOnce(100);
    listInterviewsForAdminMock.mockResolvedValueOnce([]);
    const uiCapped = await AdminInterviewsPage({ searchParams: Promise.resolve({}) });
    const { container: cappedContainer, unmount: unmountCapped } = renderWithProviders(uiCapped);
    expect(screen.getByRole('link', { name: 'Arsip Wawancara (99+)' })).toHaveAttribute(
      'href',
      '/admin?status=archived',
    );
    const cappedBadge = cappedContainer.querySelector('[data-slot="counter-badge"]');
    expect(cappedBadge).toHaveTextContent('99+');
    expect(cappedBadge).toHaveAttribute('data-capped', 'true');
    unmountCapped();

    countArchivedInterviewsForAdminMock.mockResolvedValueOnce(1);
    listInterviewsForAdminMock.mockResolvedValueOnce([
      {
        id: 'iv_arch_1',
        tenantId: 'org_a',
        tenantName: 'Tenant Alpha',
        slug: 'arsip-klinik',
        title: 'Arsip Wawancara Klinik',
        description: null,
        status: 'archived',
        visibility: 'public',
        activeShareCount: 0,
        questionCount: 3,
        estimatedMinutes: 2,
        sessionCount: 4,
        completedCount: 4,
        activeWebhookCount: 0,
        selfieMode: 'optional',
        selfieAspectRatio: '1:1',
        updatedAt: '2026-12-09T10:00:00.000Z',
        previewSessions: [
          {
            id: 'sess_1',
            respondentName: 'Budi',
            status: 'completed',
            hasPhoto: true,
            startedAt: '2026-12-09T09:00:00.000Z',
          },
        ],
      },
    ]);
    const uiArchived = await AdminInterviewsPage({
      searchParams: Promise.resolve({ status: 'archived' }),
    });
    renderWithProviders(uiArchived);

    expect(screen.getByRole('heading', { name: 'Arsip Wawancara' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Arsip Wawancara Klinik, 4 narasumber' }),
    ).toHaveAttribute('href', '/admin/interviews/iv_arch_1');
    const activeLinks = screen.getAllByRole('link', { name: 'Daftar Aktif' });
    expect(activeLinks).toHaveLength(1);
    expect(activeLinks[0]).toHaveAttribute('href', '/admin');
    expect(screen.queryByRole('link', { name: 'Keluar dari Arsip' })).not.toBeInTheDocument();
  });

  it('opens unified Facet filter sidebar without redundant Status Wawancara group and preserves lockedTenantId when resetting filters', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <AdminInterviewsFilterBar
        lockedTenantId="org_b"
        initialTenantId="org_b"
        initialQuery="klinik"
        initialVisibility="private"
      />,
    );

    expect(
      screen.getByRole('searchbox', { name: 'Cari wawancara' }).parentElement?.className,
    ).toContain('sm:max-w-sm');

    await user.click(screen.getByRole('button', { name: 'Hapus pencarian wawancara' }));
    expect(routerReplaceMock).toHaveBeenCalledWith('/admin?tenantId=org_b', { scroll: false });

    await user.click(screen.getByRole('button', { name: /Filter daftar wawancara/i }));
    expect(screen.queryByText('Status Wawancara')).not.toBeInTheDocument();
    expect(screen.getByText('Akses & Visibilitas')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset Filter' }));
    expect(routerReplaceMock).toHaveBeenCalledWith('/admin?tenantId=org_b', { scroll: false });
  });
});
