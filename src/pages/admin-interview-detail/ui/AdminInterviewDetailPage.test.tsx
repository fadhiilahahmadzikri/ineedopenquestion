import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

const requireAdminServerMock = vi.fn();
const getInterviewByIdMock = vi.fn();
const listSessionsMock = vi.fn();
const listMaskedDestinationsMock = vi.fn();
const listAllLinksMock = vi.fn();

vi.mock('next/navigation', () => ({
  notFound: vi.fn(),
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
}));

vi.mock('@/features/admin-auth/server', () => ({
  requireAdminServer: () => requireAdminServerMock(),
}));

vi.mock('@/entities/interview/server', () => ({
  getInterviewByIdForAdmin: (...args: unknown[]) => getInterviewByIdMock(...args),
}));

vi.mock('@/entities/session/server', () => ({
  listSessionsForAdmin: (...args: unknown[]) => listSessionsMock(...args),
}));

vi.mock('@/features/archive-audio/server', () => ({
  listMaskedDestinations: (...args: unknown[]) => listMaskedDestinationsMock(...args),
  listAllInterviewDestinationLinks: (...args: unknown[]) => listAllLinksMock(...args),
}));

vi.mock('@/features/export-responses/server', () => ({
  serializeAdminSessionList: () => ({
    totalCount: 0,
    page: 1,
    pageSize: 20,
    totalPages: 1,
    items: [],
  }),
}));

vi.mock('@/entities/session', () => ({
  LiveInterviewBadge: () => null,
}));

vi.mock('@/widgets/admin-shell', () => ({
  AdminBreadcrumbOverride: () => null,
}));

vi.mock('./AdminInterviewDetailSessionsSection', () => ({
  AdminInterviewDetailSessionsSection: () => <div data-testid="detail-sessions-section" />,
}));

import { AdminInterviewDetailPage } from './AdminInterviewDetailPage';

describe('AdminInterviewDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminServerMock.mockResolvedValue({
      ok: true,
      value: {
        userId: 'usr_1',
        email: 'admin@example.com',
        tenantId: 'org_1',
        tenantName: 'Clinic Alpha',
        isMasterAdmin: false,
      },
    });
    getInterviewByIdMock.mockResolvedValue({
      id: 'iv_1',
      tenantId: 'org_1',
      slug: 'survei-pasien',
      title: 'Survei Pengalaman Pasien',
      status: 'published',
      visibility: 'private',
      activeShareCount: 2,
      definition: {},
    });
    listSessionsMock.mockResolvedValue({ totalCount: 12, items: [] });
    listMaskedDestinationsMock.mockResolvedValue([]);
    listAllLinksMock.mockResolvedValue([{ interviewId: 'iv_1', destinationId: 'd1', isActive: true }]);
  });

  it('renders vertical Status above Tautan with side-by-side Sesi Masuk and Webhook Aktif bento KPI layout', async () => {
    const ui = await AdminInterviewDetailPage({
      params: Promise.resolve({ interviewId: 'iv_1' }),
      searchParams: Promise.resolve({}),
    });
    render(<TooltipProvider>{ui}</TooltipProvider>);

    const statusTile = screen.getByText('Status').closest('[data-slot="kpi-stat-tile"]');
    const tautanTile = screen.getByText('Tautan').closest('[data-slot="kpi-stat-tile"]');
    const sesiTile = screen.getByText('Sesi Masuk').closest('[data-slot="kpi-stat-tile"]');
    const webhookTile = screen.getByText('Webhook Aktif').closest('[data-slot="kpi-stat-tile"]');

    expect(statusTile).toHaveClass('col-span-2', 'lg:col-span-1');
    expect(tautanTile).toHaveClass('col-span-2', 'lg:col-span-1');
    expect(sesiTile?.className).not.toContain('col-span-2');
    expect(webhookTile?.className).not.toContain('col-span-2');
    expect(screen.getByText('12 sesi')).toBeInTheDocument();
    expect(screen.getByText('1 saluran')).toBeInTheDocument();
  });

  it('positions Edit mode Share and More actions inside the right sidebar slot above Editor Visual & Massal', async () => {
    getInterviewByIdMock.mockResolvedValueOnce({
      id: 'iv_1',
      tenantId: 'org_1',
      slug: 'survei-pasien',
      title: 'Survei Pengalaman Pasien',
      status: 'published',
      visibility: 'private',
      activeShareCount: 2,
      definition: {
        schemaVersion: 1,
        slug: 'survei-pasien',
        title: 'Survei Pengalaman Pasien',
        locale: 'id-ID',
        start: 'q1',
        settings: {
          maxAnswerSeconds: 90,
          retentionDays: 365,
          consent: { version: '1.0', title: 'Persetujuan', body: 'Saya setuju.' },
          review: { perAnswerConfirm: true, finalReview: true },
        },
        questions: [
          { id: 'q1', type: 'open', prompt: 'Bagaimana layanan?', optional: false, next: 'end' },
          { id: 'end', type: 'end', title: 'Terima kasih', message: 'Selesai.' },
        ],
      },
    });
    const ui = await AdminInterviewDetailPage({
      params: Promise.resolve({ interviewId: 'iv_1' }),
      searchParams: Promise.resolve({ mode: 'edit' }),
    });
    render(<TooltipProvider>{ui}</TooltipProvider>);

    const editorHeading = screen.getByText('Editor Visual & Massal');
    const sidebarAside = editorHeading.closest('aside');
    const sidebarColumn = sidebarAside?.parentElement ?? null;
    expect(sidebarAside).not.toBeNull();
    expect(sidebarColumn).not.toBeNull();

    expect(screen.queryByRole('button', { name: /^Bagikan/i })).not.toBeInTheDocument();
    const actionsButton = screen.getByRole('button', { name: /Menu aksi wawancara/i });
    const stickySidebar = document.querySelector('[data-slot="builder-sticky-sidebar"]');
    const pageOuter = screen.getByText('Survei Pengalaman Pasien').closest('.mx-auto.flex');
    expect(pageOuter).toHaveClass('gap-0');
    expect(stickySidebar).not.toBeNull();
    expect(stickySidebar?.className).toContain('lg:sticky');
    expect(stickySidebar?.className).toContain('lg:z-20');
    expect(stickySidebar?.className).toContain('top-14');
    expect(stickySidebar?.className).not.toContain('before:-top-2');
    expect(sidebarColumn).toContainElement(actionsButton);
    expect(sidebarAside).not.toContainElement(actionsButton);
    const builderSearchTrigger = within(stickySidebar as HTMLElement).getByRole('button', {
      name: 'Cari pertanyaan atau pengaturan formulir',
    });
    expect(builderSearchTrigger).toHaveClass('flex-1', 'min-w-0');
    expect(sidebarAside).not.toContainElement(builderSearchTrigger);
  });
});
