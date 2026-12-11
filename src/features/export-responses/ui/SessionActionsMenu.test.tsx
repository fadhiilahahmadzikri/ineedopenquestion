import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { ExportJobsProvider } from '../model/export-jobs-provider';
import { SessionActionsMenu } from './SessionActionsMenu';

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

vi.mock('@/entities/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session')>();
  return {
    ...actual,
    buildExportExcelBlob: vi.fn().mockResolvedValue(new Blob(['xlsx-stub'])),
  };
});

describe('SessionActionsMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock-session-zip'),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens MoreVert menu with session export formats and delete confirmation dialog', async () => {
    const sessionId = '8d4fbd76-741b-4bb7-a2eb-08c22b920c52';
    const fetchSpy = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'DELETE') {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          page: 1,
          pageSize: 50,
          totalSessions: 1,
          totalPages: 1,
          hasNextPage: false,
          sessions: [
            {
              sessionId,
              interviewId: '22222222-2222-4222-8222-222222222222',
              interviewTitle: 'Survei Klinik',
              interviewSlug: 'apa-aja',
              respondentName: 'Fadilah',
              status: 'completed',
              startedAt: '2026-12-07T08:00:00.000Z',
              completedAt: null,
              answers: [],
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchSpy);

    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <ExportJobsProvider>
          <SessionActionsMenu
            sessionId={sessionId}
            interviewSlug="apa-aja"
            respondentName="Fadilah"
          />
        </ExportJobsProvider>
      </TooltipProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Menu aksi sesi' });
    expect(trigger).toHaveClass('size-10', 'max-md:size-11');
    expect(trigger.className).not.toContain('md:size-9');
    await user.click(trigger);

    expect(
      await screen.findByRole('menuitem', { name: 'Unduh Excel (.xlsx)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Unduh JSON (.json)' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Unduh Semua (.zip)' })).toBeInTheDocument();

    await user.click(screen.getByRole('menuitem', { name: 'Hapus sesi & audio' }));
    await user.click(await screen.findByRole('button', { name: 'Hapus Permanen' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        `/api/admin/sessions/${sessionId}`,
        expect.objectContaining({ method: 'DELETE' }),
      );
      expect(pushMock).toHaveBeenCalledWith('/admin/sessions');
    });
  });

  it('downloads local ZIP backup before hard deleting when clicking Backup & Hapus', async () => {
    const sessionId = '8d4fbd76-741b-4bb7-a2eb-08c22b920c52';
    const callOrder: string[] = [];
    const fetchSpy = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (String(url).startsWith('/api/admin/export')) {
        callOrder.push('backup-export');
        return new Response(
          JSON.stringify({
            page: 1,
            pageSize: 50,
            totalSessions: 1,
            totalPages: 1,
            hasNextPage: false,
            sessions: [
              {
                sessionId,
                interviewId: '22222222-2222-4222-8222-222222222222',
                interviewTitle: 'Survei Klinik',
                interviewSlug: 'apa-aja',
                respondentName: 'Fadilah',
                status: 'completed',
                startedAt: '2026-12-07T08:00:00.000Z',
                completedAt: null,
                answers: [],
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (init?.method === 'DELETE') {
        callOrder.push('delete-session');
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchSpy);

    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <ExportJobsProvider>
          <SessionActionsMenu
            sessionId={sessionId}
            interviewSlug="apa-aja"
            respondentName="Fadilah"
          />
        </ExportJobsProvider>
      </TooltipProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Menu aksi sesi' });
    expect(trigger).toHaveClass('size-10', 'max-md:size-11');
    expect(trigger.className).not.toContain('md:size-9');
    await user.click(trigger);
    await user.click(await screen.findByRole('menuitem', { name: 'Hapus sesi & audio' }));
    await user.click(await screen.findByRole('button', { name: 'Backup & Hapus' }));

    await waitFor(() => {
      expect(callOrder).toEqual(['backup-export', 'delete-session']);
      expect(pushMock).toHaveBeenCalledWith('/admin/sessions');
    });
  });
});
