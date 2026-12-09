import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

const mockRefresh = vi.fn();
const mockPush = vi.fn();
const mockDeleteInterviewClient = vi.fn<(id: string) => Promise<void>>(async () => {});
const mockUpdateInterviewStatusClient = vi.fn<
  (
    id: string,
    status: 'published' | 'archived',
  ) => Promise<{ id: string; status: 'published' | 'archived' }>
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

import { InterviewActionsMenu } from './InterviewActionsMenu';

describe('InterviewActionsMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens MoreVert menu with edit navigation, status toggle, copy link, and hard delete confirmation', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <InterviewActionsMenu
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="apa-aja"
          title="Survei Pasien"
          status="published"
          sessionCount={2}
        />
      </TooltipProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Menu aksi wawancara' });
    await user.click(trigger);

    const editItem = await screen.findByRole('menuitem', { name: /Ubah Pertanyaan & Webhook/i });
    expect(editItem).toHaveAttribute(
      'href',
      '/admin/interviews/11111111-1111-4111-8111-111111111111?mode=edit',
    );
    expect(screen.getByRole('menuitem', { name: 'Sembunyikan wawancara' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Salin tautan narasumber' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Buka halaman narasumber' })).toBeInTheDocument();

    await user.click(screen.getByRole('menuitem', { name: 'Hapus permanen' }));
    expect(await screen.findByText(/2 sesi jawaban/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hapus Permanen' }));
    await waitFor(() => {
      expect(mockDeleteInterviewClient).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
      );
      expect(mockPush).toHaveBeenCalledWith('/admin');
    });
  });

  it('shows Mode Flowchart inside MoreVert menu in edit mode and invokes callback', async () => {
    const user = userEvent.setup();
    const onOpenFlowchart = vi.fn();

    render(
      <TooltipProvider>
        <InterviewActionsMenu
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="apa-aja"
          title="Survei Pasien"
          status="published"
          sessionCount={0}
          isEditMode
          onOpenFlowchart={onOpenFlowchart}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi wawancara' }));
    const flowchartItem = await screen.findByRole('menuitem', { name: /Mode Flowchart/i });
    await user.click(flowchartItem);

    expect(onOpenFlowchart).toHaveBeenCalledTimes(1);
  });

  it('disables copy and open link items in MoreVert when private interview has zero active shares', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <InterviewActionsMenu
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="apa-aja"
          title="Survei Privat"
          status="published"
          visibility="private"
          activeShareCount={0}
          sessionCount={0}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi wawancara' }));
    expect(
      await screen.findByRole('menuitem', { name: /Salin tautan \(undang penerima dulu\)/i }),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('menuitem', { name: 'Buka halaman narasumber' }),
    ).toHaveAttribute('aria-disabled', 'true');
  });
});
