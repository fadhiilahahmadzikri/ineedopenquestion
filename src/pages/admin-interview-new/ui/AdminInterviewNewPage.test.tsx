import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/features/admin-auth/server', () => ({
  requireAdminServer: vi.fn(async () => ({
    ok: true,
    value: {
      userId: 'usr_1',
      email: 'admin@example.com',
      tenantId: 'org_1',
      tenantName: 'Klinik',
      isMasterAdmin: false,
    },
  })),
}));

vi.mock('@/features/archive-audio/server', () => ({
  listMaskedDestinations: vi.fn(async () => []),
}));

import { AdminInterviewNewPage } from './AdminInterviewNewPage';

describe('AdminInterviewNewPage', () => {
  it('matches edit-mode sticky header and top-14 sidebar geometry with zero initial gap wobble', async () => {
    const ui = await AdminInterviewNewPage({ searchParams: Promise.resolve({}) });
    const { container } = render(<TooltipProvider>{ui}</TooltipProvider>);

    const pageRoot = container.querySelector('.mx-auto.flex');
    expect(pageRoot).toHaveClass('gap-0');

    const heading = screen.getByRole('heading', { name: 'Buat Wawancara Baru' });
    const stickyHeader = heading.closest('div.sticky.top-0');
    expect(stickyHeader).not.toBeNull();
    expect(stickyHeader?.className).toContain('z-30');

    const questionsTab = screen.getByRole('tab', { name: /Daftar Pertanyaan/i });
    const stickyTabs = questionsTab.closest('div[class*="sticky"]');
    expect(stickyTabs?.className).toContain('top-14');

    const stickySidebar = container.querySelector('[data-slot="builder-sticky-sidebar"]');
    expect(stickySidebar).not.toBeNull();
    expect(stickySidebar?.className).toContain('top-14');
    expect(stickySidebar?.querySelector('.lg\\:h-14')).toBeNull();
  });
});
