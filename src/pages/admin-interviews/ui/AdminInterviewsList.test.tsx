import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminInterviewsList, type AdminInterviewListRowItem } from './AdminInterviewsList';

vi.mock('@/features/import-interview', () => ({
  InterviewRowActions: ({
    title,
    triggerVariant,
  }: {
    title: string;
    triggerVariant?: string;
  }) => (
    <button type="button" data-trigger-variant={triggerVariant}>
      {title}
    </button>
  ),
}));

function makeInterviews(
  count: number,
  status: 'published' | 'archived' = 'published',
): AdminInterviewListRowItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `iv-${idx + 1}`,
    slug: `survei-${idx + 1}`,
    title: `Survei ke-${idx + 1}`,
    status,
    visibility: idx % 2 === 0 ? 'public' : 'private',
    activeShareCount: 2,
    sessionCount: idx,
    previewSessions: Array.from({ length: Math.min(4, idx + 1) }, (__, sIdx) => ({
      id: `sess-${idx + 1}-${sIdx + 1}`,
      respondentName: `Responden ${sIdx + 1}`,
      status: 'completed',
      hasPhoto: sIdx % 2 === 1,
      startedAt: '2026-12-09T10:00:00.000Z',
    })),
  }));
}

describe('AdminInterviewsList folder grid and pagination', () => {
  it('replaces horizontal rows with hover-spread GlassFolder grid, mounts InterviewRowActions in cornerSlot, and paginates above 10 items', async () => {
    const user = userEvent.setup();

    const { container } = render(
      <TooltipProvider>
        <AdminInterviewsList interviews={makeInterviews(12)} />
      </TooltipProvider>,
    );

    const grid = container.querySelector('[data-slot="interview-folder-grid"]');
    expect(grid).not.toBeNull();
    expect(grid).toHaveClass('justify-items-start');
    expect(grid?.querySelector('[data-interview-id="iv-1"]')).toHaveClass('justify-start');
    expect(screen.queryByText('Aktif')).not.toBeInTheDocument();
    expect(screen.queryByText('Publik')).not.toBeInTheDocument();

    const firstFolderHit = screen.getByRole('link', {
      name: 'Survei ke-1, Belum ada narasumber',
    });
    expect(firstFolderHit).toHaveAttribute('href', '/admin/interviews/iv-1');
    expect(screen.getByRole('button', { name: 'Survei ke-1' })).toHaveAttribute(
      'data-trigger-variant',
      'folder-key',
    );

    expect(screen.getByText('Menampilkan 1-10 dari 12 wawancara')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navigasi halaman' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByText('Menampilkan 11-12 dari 12 wawancara')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Survei ke-11, 10 narasumber' }),
    ).toBeInTheDocument();
  });

  it('caps respondent fanned sheets at 4 and renders gradient art conditionally only on photo sheets', () => {
    const { container } = render(
      <TooltipProvider>
        <AdminInterviewsList
          interviews={[
            {
              id: 'iv-rich',
              slug: 'wawancara-klinik',
              title: 'Wawancara Klinik',
              status: 'published',
              sessionCount: 10,
              previewSessions: Array.from({ length: 6 }, (_, i) => ({
                id: `sess-${i + 1}`,
                respondentName: `Pasien ${i + 1}`,
                status: 'completed',
                hasPhoto: i === 1,
                startedAt: '2026-12-09T10:00:00.000Z',
              })),
            },
          ]}
        />
      </TooltipProvider>,
    );

    const sheetLinks = container.querySelectorAll('.gf-sheet');
    expect(sheetLinks).toHaveLength(4);
    expect(container.querySelectorAll('.gf-sheet--art')).toHaveLength(1);
    expect(container.querySelectorAll('.gf-lines')).toHaveLength(3);
  });

  it('visually mutes archived folders while keeping them interactive in Archive folder grid', () => {
    const { container } = render(
      <TooltipProvider>
        <AdminInterviewsList interviews={makeInterviews(2, 'archived')} />
      </TooltipProvider>,
    );

    const archivedCard = container.querySelector('[data-interview-id="iv-1"]');
    expect(archivedCard).toHaveAttribute('data-archived', 'true');
    expect(archivedCard).toHaveClass('opacity-85');
    expect(
      screen.getByRole('link', { name: 'Survei ke-1, Belum ada narasumber' }),
    ).toHaveAttribute('href', '/admin/interviews/iv-1');
  });
});
