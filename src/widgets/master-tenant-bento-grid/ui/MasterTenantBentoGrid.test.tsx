import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { WorkspaceSummary } from '@/entities/workspace';
import { PAGE_ROUTES } from '@/shared/config';
import { MasterTenantBentoGrid } from './MasterTenantBentoGrid';

function makeTenants(): WorkspaceSummary[] {
  return [
    {
      id: 'org_klinik',
      name: 'Klinik Harapan',
      slug: 'klinik-harapan',
      status: 'active',
      ownerClerkUserId: 'user_1',
      isLegacyClaimable: false,
      suspendedAt: null,
      suspendedReason: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-08T00:00:00.000Z',
      interviewCount: 5,
      sessionCount: 42,
      completedSessionCount: 38,
      webhookCount: 2,
      mediaBytes: 2_097_152,
    },
    {
      id: 'org_riset',
      name: 'Riset Nusantara',
      slug: 'riset-nusantara',
      status: 'suspended',
      ownerClerkUserId: 'user_2',
      isLegacyClaimable: true,
      suspendedAt: '2026-12-07T00:00:00.000Z',
      suspendedReason: 'Melebihi kuota uji',
      createdAt: '2026-12-02T00:00:00.000Z',
      updatedAt: '2026-12-08T00:00:00.000Z',
      interviewCount: 1,
      sessionCount: 9,
      completedSessionCount: 6,
      webhookCount: 0,
      mediaBytes: 524_288,
    },
    {
      id: 'org_edu',
      name: 'EduTech ID',
      slug: 'edutech-id',
      status: 'active',
      ownerClerkUserId: 'user_3',
      isLegacyClaimable: false,
      suspendedAt: null,
      suspendedReason: null,
      createdAt: '2026-12-03T00:00:00.000Z',
      updatedAt: '2026-12-08T00:00:00.000Z',
      interviewCount: 3,
      sessionCount: 17,
      completedSessionCount: 15,
      webhookCount: 1,
      mediaBytes: 1_048_576,
    },
  ];
}

describe('MasterTenantBentoGrid', () => {
  it('renders 3-column bento cards with real tenant stats and links to scoped interviews', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MasterTenantBentoGrid
        tenants={makeTenants()}
        mode="interviews"
        baseHref={PAGE_ROUTES.ADMIN_HOME}
      />,
    );

    const grid = container.querySelector('[data-slot="master-tenant-bento-grid"]');
    expect(grid).toHaveClass('lg:grid-cols-3');
    expect(grid).toHaveClass('gap-1');
    const traySection = grid?.parentElement;
    expect(traySection).toHaveClass('p-1');
    expect(container.querySelectorAll('[data-slot="tenant-bento-card"]')).toHaveLength(3);
    expect(container.querySelector('[data-slot="tenant-bento-card"]')).toHaveClass('min-w-0');

    expect(screen.getByText('3 tenant tersedia')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lihat Semua Tenant' })).toHaveAttribute(
      'href',
      '/admin?tenantId=all',
    );

    const cards = container.querySelectorAll<HTMLElement>('[data-slot="tenant-bento-card"]');
    const firstCard = cards[0]!;
    expect(within(firstCard).getByText('Klinik Harapan')).toBeInTheDocument();
    expect(within(firstCard).getByText('/klinik-harapan')).toBeInTheDocument();
    expect(within(firstCard).getByText('Aktif')).toBeInTheDocument();
    expect(within(firstCard).getByText('42 (38 selesai)')).toBeInTheDocument();
    expect(within(firstCard).getByText('2.00 MB')).toBeInTheDocument();
    expect(within(firstCard).getByText('2 konektor backup aktif')).toBeInTheDocument();
    expect(
      within(firstCard).getByRole('link', { name: 'Buka Daftar Wawancara' }),
    ).toHaveAttribute('href', '/admin?tenantId=org_klinik');

    const secondCard = cards[1]!;
    expect(within(secondCard).getByText('Diblokir')).toBeInTheDocument();
    expect(within(secondCard).getByText('Legacy')).toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: 'Cari nama atau slug tenant' });
    await user.type(searchInput, 'tidak-ada-xyz');
    expect(screen.getByText('Tenant tidak ditemukan')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset Pencarian' }));
    expect(container.querySelectorAll('[data-slot="tenant-bento-card"]')).toHaveLength(3);
  });

  it('renders sessions mode labels and links cleanly to /admin/sessions?tenantId=...', () => {
    render(
      <MasterTenantBentoGrid
        tenants={makeTenants().slice(0, 1)}
        mode="sessions"
        baseHref={PAGE_ROUTES.ADMIN_SESSIONS}
        allowViewAll={false}
      />,
    );

    expect(screen.queryByRole('link', { name: 'Lihat Semua Tenant' })).not.toBeInTheDocument();
    expect(screen.getByText('Jawaban Sesi Narasumber')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lihat Jawaban Masuk' })).toHaveAttribute(
      'href',
      '/admin/sessions?tenantId=org_klinik',
    );
  });

  it('renders connectors mode labels and links cleanly to /admin/connectors?tenantId=...', () => {
    render(
      <MasterTenantBentoGrid
        tenants={makeTenants().slice(0, 1)}
        mode="connectors"
        baseHref={PAGE_ROUTES.ADMIN_CONNECTORS}
        allowViewAll={false}
      />,
    );

    expect(screen.queryByRole('link', { name: 'Lihat Semua Tenant' })).not.toBeInTheDocument();
    expect(screen.getByText('Saluran Backup Terhubung')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kelola Konektor' })).toHaveAttribute(
      'href',
      '/admin/connectors?tenantId=org_klinik',
    );
  });

  it('renders empty state pointing to tenant management when no workspaces exist', () => {
    render(
      <MasterTenantBentoGrid
        tenants={[]}
        mode="interviews"
        baseHref={PAGE_ROUTES.ADMIN_HOME}
      />,
    );

    expect(screen.getByText('Belum ada tenant terdaftar')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kelola Tenant' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.ADMIN_TENANTS,
    );
  });
});
