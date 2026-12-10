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
    selfieMode: idx === 0 ? 'required' : idx === 1 ? 'optional' : 'disabled',
    selfieAspectRatio: idx === 1 ? '16:9' : '1:1',
  }));
}

describe('AdminInterviewsList accordion KPIs, top row actions, and pagination threshold', () => {
  it('keeps KPIs collapsed behind accordion, places row actions beside pills without Bagikan button, and paginates above 10 items', async () => {
    const user = userEvent.setup();

    render(
      <TooltipProvider>
        <AdminInterviewsList interviews={makeInterviews(12)} />
      </TooltipProvider>,
    );

    expect(screen.queryByRole('button', { name: 'Bagikan' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Kelola wawancara' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Statistik & Detail/i })).toHaveLength(10);
    expect(screen.queryByText('Wajib · 1:1')).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Statistik & Detail/i })[0]!);
    expect(screen.getByText('/i/survei-1')).toBeInTheDocument();
    expect(screen.getByText('5 pertanyaan (3 mnt)')).toBeInTheDocument();
    expect(screen.getByText('0 sesi (0 selesai)')).toBeInTheDocument();
    expect(screen.getByText('Wajib · 1:1')).toBeInTheDocument();

    expect(screen.getByText('Menampilkan 1-10 dari 12 wawancara')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navigasi halaman' })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Loncat ke halaman' })).toHaveValue(1);
    expect(screen.getByRole('link', { name: 'Survei ke-1' })).toHaveClass('after:absolute', 'after:inset-0');
    expect(screen.queryByRole('link', { name: 'Survei ke-11' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByText('Menampilkan 11-12 dari 12 wawancara')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Survei ke-11' })).toBeInTheDocument();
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
