import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminSessionListResponse } from '@/features/export-responses';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminSessionsView } from './AdminSessionsView';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/sessions',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/entities/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session')>();
  return {
    ...actual,
    buildExportExcelBlob: vi.fn().mockResolvedValue(new Blob(['xlsx-stub'])),
  };
});

const INITIAL_DATA: AdminSessionListResponse = {
  totalCount: 1,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  items: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      presenceKey: 'aabbccddeeff001122334455',
      interviewId: '22222222-2222-4222-8222-222222222222',
      interviewTitle: 'Survei Klinik',
      interviewSlug: 'survei-klinik',
      status: 'completed',
      locale: 'id-ID',
      respondentName: 'Budi Santoso',
      firstAnswerPreview: 'Pelayanan cepat',
      startedAt: '2026-12-07T08:00:00.000Z',
      lastSeenAt: '2026-12-07T08:05:00.000Z',
      completedAt: '2026-12-07T08:05:00.000Z',
      activeAnswerCount: 3,
    },
  ],
};

function renderSessionsView(initialData = INITIAL_DATA) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <AdminSessionsView
          initialData={initialData}
          initialParams={{}}
          basePath="/admin/sessions"
        />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('AdminSessionsView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/admin/sessions');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('hydrates from SSR initialData without issuing an immediate network request', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    renderSessionsView();

    expect(screen.getByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText('Menampilkan 1-1 dari 1 sesi')).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('fetches filtered sessions from /api/admin/sessions when search query changes', async () => {
    const nextResponse: AdminSessionListResponse = {
      ...INITIAL_DATA,
      items: [
        {
          ...INITIAL_DATA.items[0]!,
          id: '33333333-3333-4333-8333-333333333333',
          respondentName: 'Siti Aminah',
        },
      ],
    };

    const fetchSpy = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify(nextResponse), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    renderSessionsView();

    const searchInput = screen.getByRole('searchbox');
    fireEvent.change(searchInput, { target: { value: 'Siti' } });

    await waitFor(
      () => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/admin/sessions?q=Siti',
          expect.anything(),
        );
      },
      { timeout: 1500 },
    );

    await waitFor(() => {
      expect(screen.getByText('Siti Aminah')).toBeInTheDocument();
    });
    expect(screen.queryByText('Budi Santoso')).not.toBeInTheDocument();
  });

  it('moves filters inside unified Facet right sidebar, keeps Pilih Semua aligned, and supports date preset filtering', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify(INITIAL_DATA), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const { container } = renderSessionsView();
    expect(container.querySelectorAll('[data-slot="skeuomorphic-shelter"]')).toHaveLength(1);
    expect(screen.queryByText('Pilih Massal')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pilih Semua' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Filter jawaban masuk' }));
    expect(await screen.findByText('Tanggal Sesi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bulan sebelumnya' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bulan berikutnya' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Hari Ini' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/admin\/sessions\?dateFrom=\d{4}-\d{2}-\d{2}&dateTo=\d{4}-\d{2}-\d{2}/),
        expect.anything(),
      );
    });
  });

  it('preserves lockedTenantId in queries and URL when search or Facet filters are reset', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify(INITIAL_DATA), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    window.history.replaceState(null, '', '/admin/sessions?tenantId=org_b');

    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 30_000, retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <AdminSessionsView
            initialData={INITIAL_DATA}
            initialParams={{ tenantId: 'org_b' }}
            basePath="/admin/sessions"
            lockedTenantId="org_b"
          />
        </TooltipProvider>
      </QueryClientProvider>,
    );

    expect(screen.queryByRole('button', { name: 'Hapus pencarian jawaban' })).not.toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox');
    const tableCard = document.querySelector('[data-slot="table-card"]');
    expect(tableCard).not.toBeNull();
    expect(tableCard?.contains(searchInput)).toBe(false);

    const syncButton = screen.getByRole('button', { name: 'Sinkronkan data' });
    expect(syncButton).toBeInTheDocument();
    await user.click(syncButton);
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/admin/sessions?tenantId=org_b',
        expect.anything(),
      );
    });

    fireEvent.change(searchInput, { target: { value: 'Budi' } });

    await waitFor(
      () => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/admin/sessions?tenantId=org_b&q=Budi',
          expect.anything(),
        );
      },
      { timeout: 1500 },
    );

    await user.click(screen.getByRole('button', { name: 'Hapus pencarian jawaban' }));
    await waitFor(
      () => {
        expect(window.location.search).toBe('?tenantId=org_b');
      },
      { timeout: 1500 },
    );

    await user.click(screen.getByRole('button', { name: 'Filter jawaban masuk' }));
    await user.click(await screen.findByRole('radio', { name: 'Selesai' }));
    await user.click(await screen.findByRole('button', { name: 'Reset Filter' }));

    await waitFor(
      () => {
        expect(window.location.search).toBe('?tenantId=org_b');
      },
      { timeout: 1500 },
    );
  });

  it('supports long-press multi-select, single row delete, and Backup & Hapus batch flow', async () => {
    const user = userEvent.setup();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-backup-zip');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const fetchSpy = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (String(url).startsWith('/api/admin/export')) {
        return new Response(
          JSON.stringify({
            page: 1,
            pageSize: 50,
            totalSessions: 1,
            totalPages: 1,
            hasNextPage: false,
            sessions: [
              {
                sessionId: INITIAL_DATA.items[0]!.id,
                interviewId: INITIAL_DATA.items[0]!.interviewId,
                interviewTitle: 'Survei Klinik',
                interviewSlug: 'survei-klinik',
                respondentName: 'Budi Santoso',
                status: 'completed',
                startedAt: '2026-12-07T08:00:00.000Z',
                completedAt: '2026-12-07T08:05:00.000Z',
                answers: [],
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (String(url) === '/api/admin/sessions/delete' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({ deletedCount: 1, deletedIds: [INITIAL_DATA.items[0]!.id] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify(INITIAL_DATA), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchSpy);

    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderSessionsView();

    const rowText = screen.getByText('Budi Santoso');
    const rowEl = rowText.closest('tr')!;
    fireEvent.pointerDown(rowEl, { pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
    await vi.advanceTimersByTimeAsync(450);
    vi.useRealTimers();

    expect(
      await screen.findByRole('checkbox', { name: /Pilih sesi Budi Santoso/i }),
    ).toBeChecked();

    await user.click(screen.getByRole('button', { name: /Hapus \(1\)/i }));
    expect(
      await screen.findByRole('heading', { name: /Hapus permanen sesi "Budi Santoso"\?/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Backup & Hapus' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining(`/api/admin/export?sessionIds=${INITIAL_DATA.items[0]!.id}`),
        expect.anything(),
      );
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/admin/sessions/delete',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ sessionIds: [INITIAL_DATA.items[0]!.id] }),
        }),
      );
    });
  });

  it('moves sync and action controls to bottom SnackBar on Android 390px while leaving search unobstructed', async () => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 390,
    });
    const user = userEvent.setup();

    try {
      const client = new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: false } },
      });
      render(
        <QueryClientProvider client={client}>
          <TooltipProvider>
            <AdminSessionsView
              initialData={INITIAL_DATA}
              initialParams={{}}
              basePath="/admin/sessions"
            />
          </TooltipProvider>
        </QueryClientProvider>,
      );

      const snackBar = screen.getByRole('toolbar', {
        name: 'Tindakan daftar jawaban masuk',
      });
      expect(within(snackBar).getByRole('button', { name: 'Sinkronkan data' })).toBeInTheDocument();
      const selectAllBtn = within(snackBar).getByRole('button', { name: 'Pilih Semua' });
      expect(selectAllBtn).toBeInTheDocument();

      await user.click(selectAllBtn);
      const selectionSnackBar = await screen.findByRole('toolbar', {
        name: 'Tindakan pilihan sesi jawaban',
      });
      expect(
        within(selectionSnackBar).getByRole('button', { name: /Hapus \(1\)/i }),
      ).toBeInTheDocument();
      await user.click(within(selectionSnackBar).getByRole('button', { name: 'Batalkan pilihan' }));
      expect(
        await screen.findByRole('toolbar', { name: 'Tindakan daftar jawaban masuk' }),
      ).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 1024,
      });
    }
  });
});
