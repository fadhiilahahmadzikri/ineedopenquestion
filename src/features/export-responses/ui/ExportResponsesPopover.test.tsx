import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { ExportJobsProvider } from '../model/export-jobs-provider';
import { ExportJobsTray } from './ExportJobsTray';
import { ExportResponsesPopover } from './ExportResponsesPopover';

vi.mock('@/entities/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session')>();
  return {
    ...actual,
    buildExportExcelBlob: vi.fn().mockResolvedValue(new Blob(['xlsx-content'])),
  };
});

describe('ExportResponsesPopover', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock-export-url'),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('displays clean format options without fluff copy and starts a background Excel export job', async () => {
    const fetchSpy = vi.fn().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          page: 1,
          pageSize: 50,
          totalSessions: 1,
          totalPages: 1,
          hasNextPage: false,
          sessions: [
            {
              sessionId: '8d4fbd76-741b-4bb7-a2eb-08c22b920c52',
              interviewId: '11111111-1111-4111-8111-111111111111',
              interviewTitle: 'Survei Klinik',
              interviewSlug: 'apa-aja',
              respondentName: 'Budi',
              status: 'completed',
              startedAt: '2026-12-07T08:00:00.000Z',
              completedAt: null,
              answers: [],
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <ExportJobsProvider>
          <ExportResponsesPopover
            interviewId="11111111-1111-4111-8111-111111111111"
            interviewSlug="apa-aja"
          />
          <ExportJobsTray />
        </ExportJobsProvider>
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Unduh data jawaban' }));

    expect(screen.getByRole('button', { name: 'Excel (.xlsx)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'JSON (.json)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ZIP + Audio (.zip)' })).toBeInTheDocument();
    expect(screen.queryByText(/Struktur lengkap/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Siap dibuka di Excel/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excel (.xlsx)' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/admin/export?interviewId=11111111-1111-4111-8111-111111111111&pageSize=50',
        expect.anything(),
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Ekspor apa-aja')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Unduh' })).toBeInTheDocument();
    });
  });
});
