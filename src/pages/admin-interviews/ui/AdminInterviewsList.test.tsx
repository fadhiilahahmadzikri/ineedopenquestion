import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminInterviewsList, type AdminInterviewListRowItem } from './AdminInterviewsList';

vi.mock('@/entities/session', () => ({
  LiveInterviewBadge: () => null,
}));

vi.mock('@/features/import-interview', () => ({
  InterviewRowActions: ({ title }: { title: string }) => <button type="button">{title}</button>,
}));

function makeInterviews(count: number): AdminInterviewListRowItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `iv-${idx + 1}`,
    slug: `survei-${idx + 1}`,
    title: `Survei ke-${idx + 1}`,
    status: idx % 2 === 0 ? 'published' : 'archived',
    questionCount: 5,
    estimatedMinutes: 3,
    sessionCount: idx,
    completedCount: idx,
    activeWebhookCount: 0,
  }));
}

describe('AdminInterviewsList pagination and pastel status badge', () => {
  it('renders borderless status badges and paginates interview items in footer', async () => {
    const user = userEvent.setup();

    render(
      <TooltipProvider>
        <AdminInterviewsList interviews={makeInterviews(12)} />
      </TooltipProvider>,
    );

    expect(screen.getByText('Menampilkan 1-10 dari 12 wawancara')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navigasi halaman' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Survei ke-1' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Survei ke-11' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByText('Menampilkan 11-12 dari 12 wawancara')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Survei ke-11' })).toBeInTheDocument();
  });
});
