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

  it('renders icon-only tooltip actions and allows hard delete even when sessions exist', async () => {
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

    expect(screen.getByRole('button', { name: 'Salin tautan narasumber' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buka halaman narasumber' })).toHaveAttribute(
      'href',
      '/i/survei-pasien',
    );
    const deleteBtn = screen.getByRole('button', { name: 'Hapus permanen' });
    expect(deleteBtn).toBeEnabled();

    await user.click(deleteBtn);
    expect(screen.getByText(/5 sesi jawaban/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hapus Permanen' }));
    await waitFor(() => {
      expect(mockDeleteInterviewClient).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
      );
      expect(mockPush).toHaveBeenCalledWith('/admin');
    });
  });
});
