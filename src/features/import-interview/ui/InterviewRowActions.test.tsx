import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

const mockRefresh = vi.fn();
const mockPush = vi.fn();
const mockDeleteInterviewClient = vi.fn<(id: string) => Promise<void>>(async () => {});
const mockUpdateInterviewStatusClient = vi.fn<
  (id: string, status: 'published' | 'archived') => Promise<{ id: string; status: 'published' | 'archived' }>
>(async () => ({ id: 'id-1', status: 'archived' }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: mockPush,
  }),
}));

vi.mock('../api/interview.client', () => ({
  deleteInterviewClient: (id: string) => mockDeleteInterviewClient(id),
  updateInterviewStatusClient: (id: string, status: 'published' | 'archived') =>
    mockUpdateInterviewStatusClient(id, status),
}));

import { InterviewRowActions } from './InterviewRowActions';

describe('InterviewRowActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('wraps row actions inside a MoreVert context menu and allows hard delete even when sessions exist', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <InterviewRowActions
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="survei-pasien"
          title="Survei Pasien"
          status="published"
          sessionCount={5}
          showManageLink={false}
          redirectAfterDelete
        />
      </TooltipProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Menu aksi Survei Pasien' });
    expect(screen.queryByText('Salin tautan narasumber')).not.toBeInTheDocument();

    await user.click(trigger);

    expect(await screen.findByText('Salin tautan narasumber')).toBeInTheDocument();
    expect(screen.getByText('Buka halaman narasumber')).toBeInTheDocument();
    expect(screen.getByText('Sembunyikan wawancara')).toBeInTheDocument();

    const deleteItem = screen.getByText('Hapus permanen');
    await user.click(deleteItem);

    expect(await screen.findByText(/5 sesi jawaban/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hapus Permanen' }));
    await waitFor(() => {
      expect(mockDeleteInterviewClient).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
      );
      expect(mockPush).toHaveBeenCalledWith('/admin');
    });
  });
});
