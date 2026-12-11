import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminInterviewsList, type AdminInterviewListRowItem } from './AdminInterviewsList';

vi.mock('@/features/import-interview', () => ({
  InterviewRowActions: ({ title }: { title: string }) => <button type="button">{title}</button>,
}));

function makeInterviews(count: number, status: 'published' | 'archived' = 'published'): AdminInterviewListRowItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `iv-${idx + 1}`,
    slug: `survei-${idx + 1}`,
    title: `Survei ke-${idx + 1}`,
    status,
    visibility: idx % 2 === 0 ? 'public' : 'private',
    activeShareCount: 2,
    sessionCount: idx,
  }));
}

describe('AdminInterviewsList streamlined rows and pagination', () => {
  it('renders clean clickable titles with trailing MoreVert trigger only (no accordion KPIs or list badges) and paginates above 10 items', async () => {
    const user = userEvent.setup();

    render(
      <TooltipProvider>
        <AdminInterviewsList interviews={makeInterviews(12)} />
      </TooltipProvider>,
    );

    expect(screen.queryByRole('button', { name: 'Bagikan' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Kelola wawancara' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Statistik & Detail/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Aktif')).not.toBeInTheDocument();
    expect(screen.queryByText('Publik')).not.toBeInTheDocument();
    expect(screen.queryByText(/Privat/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/sedang aktif/i)).not.toBeInTheDocument();

    const firstLink = screen.getByRole('link', { name: 'Survei ke-1' });
    expect(firstLink).toHaveClass('after:absolute', 'after:inset-0', 'text-foreground');

    expect(screen.getByText('Menampilkan 1-10 dari 12 wawancara')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navigasi halaman' })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Loncat ke halaman' })).toHaveValue(1);
    expect(screen.queryByRole('link', { name: 'Survei ke-11' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByText('Menampilkan 11-12 dari 12 wawancara')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Survei ke-11' })).toBeInTheDocument();
  });

  it('visually mutes archived rows while keeping them clickable to detail page', () => {
    render(
      <TooltipProvider>
        <AdminInterviewsList interviews={makeInterviews(2, 'archived')} />
      </TooltipProvider>,
    );

    const archivedLink = screen.getByRole('link', { name: 'Survei ke-1' });
    expect(archivedLink).toHaveClass('text-muted-foreground');
    expect(archivedLink).toHaveAttribute('href', '/admin/interviews/iv-1');
    expect(screen.queryByText('Diarsipkan')).not.toBeInTheDocument();
  });

  it('hides pagination navigation and summary count when item count is 10 or fewer', () => {
    render(
      <TooltipProvider>
        <AdminInterviewsList interviews={makeInterviews(8)} />
      </TooltipProvider>,
    );

    expect(screen.queryByText(/Menampilkan/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Navigasi halaman' })).not.toBeInTheDocument();
  });
});
