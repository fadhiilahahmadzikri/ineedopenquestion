import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminArchiveConsole } from './AdminArchiveConsole';

describe('AdminArchiveConsole live background queue', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps live sending batch and auto-expanded milestones visible after closing ArchiveBatchDialog', async () => {
    const user = userEvent.setup();

    const sendingBatch = {
      id: 'batch-live-queue-1',
      interviewId: null,
      destinationIds: ['11111111-1111-4111-8111-111111111111'],
      status: 'sending' as const,
      fileCount: 2,
      totalAudioBytes: 1536,
      zipPartCount: 0,
      deletedFromStorage: false,
      currentStage: 'selecting_candidates' as const,
      errorMessage: null,
      milestones: [
        {
          stage: 'selecting_candidates' as const,
          status: 'in_progress' as const,
          startedAt: '2026-12-15T01:00:00.000Z',
          finishedAt: null,
          detail: '2 berkas dipilih (1.50 KB)',
        },
      ],
      createdAt: '2026-12-15T01:00:00.000Z',
      completedAt: null,
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/admin/archive/batches')) {
        return new Response(
          JSON.stringify({
            queued: true,
            batch: sendingBatch,
            runResult: {
              batchId: sendingBatch.id,
              archivedCount: 0,
              deletedCount: 0,
              freedBytes: 0,
              partsSent: 0,
              missingFromStorageCount: 0,
              remainingFiles: 0,
              remainingBytes: 0,
            },
          }),
          { status: 202, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(
        JSON.stringify({
          stats: {
            storedFileCount: 2,
            storedTotalBytes: 1536,
            unarchivedCompletedCount: 2,
            unarchivedCompletedBytes: 1536,
            unarchivedAbandonedCount: 0,
            unarchivedAbandonedBytes: 0,
            unarchivedInProgressCount: 0,
            unarchivedInProgressBytes: 0,
            archivedStillInStorageCount: 0,
            archivedStillInStorageBytes: 0,
            byProvider: {
              r2: { audioFileCount: 2, audioBytes: 1536, selfieFileCount: 0, selfieBytes: 0, totalBytes: 1536 },
              supabase: { audioFileCount: 0, audioBytes: 0, selfieFileCount: 0, selfieBytes: 0, totalBytes: 0 },
            },
          },
          dbStats: {
            databaseBytes: 1000,
            quotaBytes: 500000,
            publicSchemaBytes: 500,
            systemOverheadBytes: 500,
            tableSizes: [],
            purgeableBackedUpSessionsCount: 0,
            purgeableBackedUpAnswersCount: 0,
            purgeableBackedUpAudioPathsCount: 0,
            activeLiveSessionsCount: 0,
          },
          destinations: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              name: 'Google Drive Klinik',
              platform: 'google_drive',
              maskedTarget: 'Folder: arsip',
              isEnabled: true,
              createdAt: '2026-12-07T08:00:00.000Z',
            },
          ],
          batches: [sendingBatch],
          interviews: [],
          interviewLinks: [],
          pendingCounts: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    render(
      <TooltipProvider>
        <AdminArchiveConsole
          isPlatformAdmin={false}
          initialStorageConfig={null}
          initialOverview={{
            stats: {
              storedFileCount: 2,
              storedTotalBytes: 1536,
              unarchivedCompletedCount: 2,
              unarchivedCompletedBytes: 1536,
              unarchivedAbandonedCount: 0,
              unarchivedAbandonedBytes: 0,
              unarchivedInProgressCount: 0,
              unarchivedInProgressBytes: 0,
              archivedStillInStorageCount: 0,
              archivedStillInStorageBytes: 0,
              byProvider: {
                r2: { audioFileCount: 2, audioBytes: 1536, selfieFileCount: 0, selfieBytes: 0, totalBytes: 1536 },
                supabase: { audioFileCount: 0, audioBytes: 0, selfieFileCount: 0, selfieBytes: 0, totalBytes: 0 },
              },
            },
            dbStats: {
              databaseBytes: 1000,
              quotaBytes: 500000,
              publicSchemaBytes: 500,
              systemOverheadBytes: 500,
              tableSizes: [],
              purgeableBackedUpSessionsCount: 0,
              purgeableBackedUpAnswersCount: 0,
              purgeableBackedUpAudioPathsCount: 0,
              activeLiveSessionsCount: 0,
            },
            destinations: [
              {
                id: '11111111-1111-4111-8111-111111111111',
                name: 'Google Drive Klinik',
                platform: 'google_drive',
                maskedTarget: 'Folder: arsip',
                isEnabled: true,
                createdAt: '2026-12-07T08:00:00.000Z',
              },
            ],
            batches: [],
            interviews: [],
            interviewLinks: [],
            pendingCounts: {},
          }}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Kirim Arsip Sekarang' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Kirim Backup \(1 Paket\)/i }));
    await user.click(await screen.findByRole('button', { name: 'Kirim 1 Paket' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/admin/archive/batches',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Close' }));
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('Riwayat Pengiriman Arsip (1)')).toBeInTheDocument();
    expect(await screen.findByText('2 berkas dipilih (1.50 KB)')).toBeVisible();
  });
});
