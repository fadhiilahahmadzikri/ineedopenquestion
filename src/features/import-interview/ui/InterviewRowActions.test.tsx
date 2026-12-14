import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { archivedInterviewsCountQueryKeys } from '../model/use-archived-interviews-count-query';

const mockRefresh = vi.fn();
const mockPush = vi.fn();
const mockDeleteInterviewClient = vi.fn<(id: string) => Promise<void>>(async () => {});
const mockUpdateInterviewStatusClient = vi.fn<
  (id: string, status: 'published' | 'archived') => Promise<{ id: string; status: 'published' | 'archived' }>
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
  slug: 'survei-pasien',
  title: 'Survei Pasien',
  definition: { schemaVersion: 1, slug: 'survei-pasien' },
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
    const editLink = screen.getByRole('menuitem', { name: 'Sesuaikan wawancara' });
    expect(editLink).toHaveAttribute(
      'href',
      '/admin/interviews/11111111-1111-4111-8111-111111111111?mode=edit',
    );
    expect(screen.getByText('Buka halaman narasumber')).toBeInTheDocument();
    expect(screen.getByText('Arsipkan wawancara')).toBeInTheDocument();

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

  it('disables copy link and opens Share dialog action when private interview has zero active shares', async () => {
    const user = userEvent.setup();
    const onOpenShareDialog = vi.fn();

    render(
      <TooltipProvider>
        <InterviewRowActions
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="survei-privat"
          title="Survei Privat"
          status="published"
          visibility="private"
          activeShareCount={0}
          sessionCount={0}
          onOpenShareDialog={onOpenShareDialog}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi Survei Privat' }));

    const copyItem = await screen.findByRole('menuitem', {
      name: 'Salin tautan narasumber',
    });
    expect(copyItem).toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getByRole('menuitem', { name: 'Bagikan wawancara' }));
    expect(onOpenShareDialog).toHaveBeenCalledTimes(1);
  });

  it('keeps menu open showing Memproses... + trailing spinner while Salin Teks JSON fetches and closes after copy', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    let resolveFetch!: (val: {
      interviewId: string;
      slug: string;
      title: string;
      definition: Record<string, unknown>;
    }) => void;
    mockFetchInterviewDefinitionClient.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(
      <TooltipProvider>
        <InterviewRowActions
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="survei-pasien"
          title="Survei Pasien"
          status="published"
          sessionCount={0}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi Survei Pasien' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Salin Teks JSON' }));

    const pendingItem = await screen.findByRole('menuitem', { name: /Memproses.../i });
    expect(pendingItem).toBeInTheDocument();
    expect(
      pendingItem.querySelector('[data-slot="dropdown-menu-item-spinner"]'),
    ).not.toBeNull();

    resolveFetch({
      interviewId: '11111111-1111-4111-8111-111111111111',
      slug: 'survei-pasien',
      title: 'Survei Pasien',
      definition: { schemaVersion: 1, slug: 'survei-pasien' },
    });

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        JSON.stringify({ schemaVersion: 1, slug: 'survei-pasien' }, null, 2),
      );
      expect(screen.queryByRole('menuitem', { name: /Memproses.../i })).not.toBeInTheDocument();
    });
  });

  it('invalidates archived-count React Query cache after archiving an interview', async () => {
    const user = userEvent.setup();
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 30_000, retry: false } },
    });
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    render(
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <InterviewRowActions
            interviewId="11111111-1111-4111-8111-111111111111"
            slug="survei-pasien"
            title="Survei Pasien"
            status="published"
            sessionCount={0}
          />
        </TooltipProvider>
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi Survei Pasien' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Arsipkan wawancara' }));
    await user.click(await screen.findByRole('button', { name: 'Arsipkan' }));

    await waitFor(() => {
      expect(mockUpdateInterviewStatusClient).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
        'archived',
      );
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: archivedInterviewsCountQueryKeys.all,
      });
    });
  });

  it('invokes QR dialog launcher from row action menu when supplied', async () => {
    const user = userEvent.setup();
    const onOpenQrDialog = vi.fn();

    render(
      <TooltipProvider>
        <InterviewRowActions
          interviewId="11111111-1111-4111-8111-111111111111"
          slug="survei-pasien"
          title="Survei Pasien"
          status="published"
          sessionCount={0}
          onOpenQrDialog={onOpenQrDialog}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi Survei Pasien' }));
    await user.click(await screen.findByRole('menuitem', { name: 'QR Wawancara' }));
    expect(onOpenQrDialog).toHaveBeenCalledTimes(1);
  });
});
