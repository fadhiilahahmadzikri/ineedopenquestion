import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

const replaceMock = vi.fn();
const refreshMock = vi.fn();
const resendMock = vi.fn();
const revokeMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, refresh: refreshMock }),
  usePathname: () => '/admin/invitations',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/share-interview', async () => {
  const actual = await vi.importActual<typeof import('@/features/share-interview')>(
    '@/features/share-interview',
  );
  return {
    ...actual,
    resendInterviewShareClient: (...args: unknown[]) => resendMock(...args),
    revokeInterviewShareClient: (...args: unknown[]) => revokeMock(...args),
  };
});

import { AdminSentInvitationsView } from './AdminSentInvitationsView';

describe('AdminSentInvitationsView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sampleOverview = {
    dailyResendRemaining: 50,
    totalCount: 1,
    page: 1,
    pageSize: 20,
    totalPages: 1,
    items: [
      {
        shareId: 'share_1',
        tenantId: 'org_1',
        tenantName: 'Klinik Sentosa',
        interviewId: 'int_1',
        interviewTitle: 'Evaluasi Pasien Rawat Jalan',
        interviewSlug: 'evaluasi-pasien',
        interviewVisibility: 'private' as const,
        interviewStatus: 'published' as const,
        email: 'budi@contoh.id',
        status: 'invited' as const,
        invitedAt: '2026-12-01T10:00:00.000Z',
        acceptedAt: null,
        revokedAt: null,
        lastNotifiedAt: null,
        expiresAt: '2026-12-30T10:00:00.000Z',
        outboxStatus: 'sent' as const,
        outboxErrorCode: null,
        resendAvailableAt: null,
      },
    ],
  };

  it('renders minimal sent invitations table without KPI cards and opens unified Facet sidebar', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TooltipProvider>
        <AdminSentInvitationsView
          overview={sampleOverview}
          interviews={[{ id: 'int_1', title: 'Evaluasi Pasien Rawat Jalan' }]}
          initialFilters={{ tenantId: 'org_1' }}
          showTenantColumn={false}
        />
      </TooltipProvider>,
    );

    expect(container.querySelector('[data-slot="kpi-stat-tile"]')).toBeNull();
    expect(screen.getByText('budi@contoh.id')).toBeInTheDocument();
    expect(screen.getAllByText('Evaluasi Pasien Rawat Jalan').length).toBeGreaterThan(0);

    const facetTrigger = screen.getByRole('button', { name: 'Filter undangan terkirim' });
    await user.click(facetTrigger);
    expect(screen.getByText('Status Undangan')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Aktif' }));
    expect(replaceMock).toHaveBeenCalledWith('/admin/invitations?status=accepted', {
      scroll: false,
    });
  });

  it('supports resending email and revoking invitation access via row menu', async () => {
    const user = userEvent.setup();
    resendMock.mockResolvedValueOnce({ queued: true, nextRetryAllowedAt: '2026-12-10T11:00:00Z' });
    revokeMock.mockResolvedValueOnce({ revokedCount: 1, blockedSessionCount: 0 });

    render(
      <TooltipProvider>
        <AdminSentInvitationsView
          overview={sampleOverview}
          interviews={[{ id: 'int_1', title: 'Evaluasi Pasien Rawat Jalan' }]}
          initialFilters={{ tenantId: 'org_1' }}
          showTenantColumn={false}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Aksi untuk budi@contoh.id' }));
    await user.click(await screen.findByText('Kirim ulang email'));
    await waitFor(() => {
      expect(resendMock).toHaveBeenCalledWith('int_1', 'share_1');
      expect(refreshMock).toHaveBeenCalled();
    });

    await user.click(screen.getByRole('button', { name: 'Aksi untuk budi@contoh.id' }));
    await user.click(await screen.findByText('Cabut Akses'));
    await user.click(await screen.findByRole('button', { name: 'Ya, Cabut Akses' }));
    await waitFor(() => {
      expect(revokeMock).toHaveBeenCalledWith('int_1', 'share_1');
    });
  });

  it('disables resending on public interviews so emails are not queued silently', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <AdminSentInvitationsView
          overview={{
            ...sampleOverview,
            items: [{ ...sampleOverview.items[0]!, interviewVisibility: 'public' }],
          }}
          interviews={[{ id: 'int_1', title: 'Evaluasi Pasien Rawat Jalan' }]}
          initialFilters={{ tenantId: 'org_1' }}
          showTenantColumn={false}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Aksi untuk budi@contoh.id' }));
    const resendItem = await screen.findByRole('menuitem', {
      name: 'Kirim ulang (khusus mode Privat)',
    });
    expect(resendItem).toHaveAttribute('aria-disabled', 'true');
    expect(resendMock).not.toHaveBeenCalled();
  });
});
