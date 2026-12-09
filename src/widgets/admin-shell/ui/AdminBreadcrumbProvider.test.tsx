import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PAGE_ROUTES } from '@/shared/config';
import {
  AdminBreadcrumbOverride,
  AdminBreadcrumbProvider,
  AdminNavbarBreadcrumb,
} from './AdminBreadcrumbProvider';

const mockPathname = vi.hoisted(() => ({ current: '/admin' }));

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.current,
}));

describe('AdminNavbarBreadcrumb and AdminBreadcrumbOverride', () => {
  it('resolves static admin routes in the navbar without extra overrides', () => {
    mockPathname.current = PAGE_ROUTES.ADMIN_INTERVIEW_NEW;
    const { rerender } = render(
      <AdminBreadcrumbProvider>
        <AdminNavbarBreadcrumb />
      </AdminBreadcrumbProvider>,
    );

    expect(screen.getByRole('link', { name: 'Wawancara' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.ADMIN_HOME,
    );
    expect(screen.getByText('Buat Baru')).toBeInTheDocument();

    mockPathname.current = PAGE_ROUTES.ADMIN_SYSTEM;
    rerender(
      <AdminBreadcrumbProvider>
        <AdminNavbarBreadcrumb />
      </AdminBreadcrumbProvider>,
    );

    expect(screen.getByText('Monitor Sistem')).toBeInTheDocument();
  });

  it('applies AdminBreadcrumbOverride for dynamic routes and resets on unmount', () => {
    mockPathname.current = '/admin/interviews/int-123';
    const { rerender } = render(
      <AdminBreadcrumbProvider>
        <AdminNavbarBreadcrumb />
        <AdminBreadcrumbOverride
          items={[
            { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
            { label: 'Evaluasi Klinik', href: '/admin/interviews/int-123' },
            { label: 'Ubah Pertanyaan & Webhook' },
          ]}
        />
      </AdminBreadcrumbProvider>,
    );

    expect(screen.getByRole('link', { name: 'Wawancara' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Evaluasi Klinik' })).toHaveAttribute(
      'href',
      '/admin/interviews/int-123',
    );
    expect(screen.getByText('Ubah Pertanyaan & Webhook')).toBeInTheDocument();

    mockPathname.current = PAGE_ROUTES.ADMIN_ARCHIVE;
    rerender(
      <AdminBreadcrumbProvider>
        <AdminNavbarBreadcrumb />
      </AdminBreadcrumbProvider>,
    );

    expect(screen.queryByText('Ubah Pertanyaan & Webhook')).not.toBeInTheDocument();
    expect(screen.getByText('Penyimpanan & Arsip')).toBeInTheDocument();
  });
});
