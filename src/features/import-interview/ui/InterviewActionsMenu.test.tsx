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

const mockFetchInterviewDefinitionClient = vi.fn<
  (id: string) => Promise<{
    interviewId: string;
    slug: string;
    title: string;
    definition: Record<string, unknown>;
  }>
>(async (id) => ({
  interviewId: id,
  slug: 'apa-aja',
  title: 'Survei Pasien',
  definition: { schemaVersion: 1, slug: 'apa-aja' },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: mockPush,
  }),
}));

vi.mock('../api/interview.client', () => ({
  deleteInterviewClient: (id: string) => mockDeleteInterviewClient(id),
  fetchInterviewDefinitionClient: (id: string) => mockFetchInterviewDefinitionClient(id),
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

    const editItem = await screen.findByRole('menuitem', { name: /Sesuaikan Wawancara Ini/i });
    expect(editItem).toHaveAttribute(
      'href',
      '/admin/interviews/11111111-1111-4111-8111-111111111111?mode=edit',
    );
    expect(screen.getByRole('menuitem', { name: 'Arsipkan wawancara' })).toBeInTheDocument();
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
      await screen.findByRole('menuitem', { name: 'Salin tautan narasumber' }),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('menuitem', { name: 'Buka halaman narasumber' }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('fetches interview definition JSON and copies text when clicking Salin Teks JSON', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(
      <TooltipProvider>
        <InterviewActionsMenu
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="apa-aja"
          title="Survei Pasien"
          status="published"
          sessionCount={0}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi wawancara' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Salin Teks JSON' }));

    await waitFor(() => {
      expect(mockFetchInterviewDefinitionClient).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
      );
      expect(writeText).toHaveBeenCalledWith(
        JSON.stringify({ schemaVersion: 1, slug: 'apa-aja' }, null, 2),
      );
    });
  });

  it('renders QR Wawancara item pointing directly to standalone QR page in new tab', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <InterviewActionsMenu
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="apa-aja"
          title="Survei Pasien"
          status="published"
          sessionCount={0}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi wawancara' }));
    const qrItem = await screen.findByRole('menuitem', { name: 'QR Wawancara' });
    expect(qrItem).toHaveAttribute('href', '/i/apa-aja/qr');
    expect(qrItem).toHaveAttribute('target', '_blank');
  });
});
