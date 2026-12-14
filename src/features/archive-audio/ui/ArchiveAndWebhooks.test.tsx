import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { notifySessionPurgeOutcome, notifyStoragePurgeOutcome } from '../lib/purge-feedback';
import { WebhookBackupProvider } from '../model/webhook-backup-provider';
import { AdminArchiveConsole } from './AdminArchiveConsole';
import { ArchiveBatchHistory } from './ArchiveBatchHistory';
import { ArchiveBatchRunner } from './ArchiveBatchRunner';
import { BackupConnectorsSection } from './BackupConnectorsSection';
import { DestinationRow } from './DestinationRow';
import { PostBackupCleanupDialog } from './PostBackupCleanupDialog';
import { StorageUsageCard } from './StorageUsageCard';

const SAMPLE_DB_STATS = {
  databaseBytes: 12_000_000,
  quotaBytes: 500 * 1024 * 1024,
  publicSchemaBytes: 600_000,
  systemOverheadBytes: 11_400_000,
  tableSizes: [{ tableName: 'answers', totalBytes: 2_000_000, rowEstimate: 42 }],
  purgeableBackedUpSessionsCount: 2,
  purgeableBackedUpAnswersCount: 6,
  purgeableBackedUpAudioPathsCount: 1,
  activeLiveSessionsCount: 1,
};

const EMPTY_BY_PROVIDER = {
  r2: { audioFileCount: 1, audioBytes: 1024, selfieFileCount: 1, selfieBytes: 512, totalBytes: 1536 },
  supabase: { audioFileCount: 2, audioBytes: 1024, selfieFileCount: 0, selfieBytes: 0, totalBytes: 1024 },
};

const SAMPLE_STORAGE_CONFIG = {
  activeProvider: 'r2' as const,
  updatedAt: '2026-12-09T00:00:00.000Z',
  configError: null,
  providers: [
    { id: 'r2' as const, configured: true, missingKeys: [] },
    { id: 'supabase' as const, configured: true, missingKeys: [] },
  ],
};

describe('Archive and Webhooks refined UI', () => {
  it('renders 2-grid Supabase KPIs with logo, 4-grid status KPIs, and moves archive tooling into header MoreVert menu', async () => {
    const user = userEvent.setup();

    const { container } = render(
      <TooltipProvider>
        <AdminArchiveConsole
          isPlatformAdmin
          initialStorageConfig={SAMPLE_STORAGE_CONFIG}
          initialOverview={{
            stats: {
              storedFileCount: 3,
              storedTotalBytes: 2048,
              unarchivedCompletedCount: 2,
              unarchivedCompletedBytes: 1536,
              unarchivedAbandonedCount: 0,
              unarchivedAbandonedBytes: 0,
              unarchivedInProgressCount: 0,
              unarchivedInProgressBytes: 0,
              archivedStillInStorageCount: 1,
              archivedStillInStorageBytes: 512,
              byProvider: EMPTY_BY_PROVIDER,
            },
            dbStats: SAMPLE_DB_STATS,
            destinations: [
              {
                id: 'dest-1',
                name: 'Google Drive Klinik',
                platform: 'google_drive',
                maskedTarget: 'Folder: open-question-backup',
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

    expect(screen.getByText('Driver Penyimpanan Aktif')).toBeInTheDocument();
    expect(screen.queryByText(/Aktif:\s*Cloudflare R2/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Kredensial server siap')).not.toBeInTheDocument();
    expect(
      screen.getByRole('radiogroup', { name: 'Pilih driver penyimpanan aktif' }).closest('[data-slot="grouped-list"]'),
    ).toBeNull();
    expect(screen.getByRole('heading', { name: 'Cloudflare R2 Storage' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Supabase Storage' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Database PostgreSQL' })).toBeInTheDocument();
    expect(container.querySelectorAll('img[src="/brands/supabase.svg"]')).toHaveLength(3);
    expect(container.querySelectorAll('img[src="/brands/cloudflare-r2.svg"]')).toHaveLength(2);

    expect(screen.getByText('Total File Audio')).toBeInTheDocument();
    expect(screen.getByText('Siap Diarsipkan')).toBeInTheDocument();
    expect(screen.getByText('Sudah Terarsip')).toBeInTheDocument();
    expect(screen.getByText('Siap Di-purge (DB)')).toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: /Gabungkan ZIP Bagian/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Bersihkan 1 File Terarsip/i }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu kapasitas Supabase Storage' }));
    expect(await screen.findByRole('menuitem', { name: /Bersihkan 1 File Terarsip/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu kapasitas Database PostgreSQL' }));
    expect(await screen.findByRole('menuitem', { name: /Purge Sesi Ter-backup \(2\)/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu utilitas penyimpanan dan arsip' }));
    expect(await screen.findByText(/Backup & Arsipkan Rekaman \(2\)/i)).toBeInTheDocument();
    expect(screen.getByText('Pemantauan Sistem & Keepalive')).toBeInTheDocument();

    await user.click(screen.getByText('Gabungkan ZIP Bagian'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tutup' }));
  });

  it('renders flat ArchiveBatchHistory rows without table wrappers', () => {
    const { container } = render(
      <ArchiveBatchHistory
        batches={[
          {
            id: 'b-1',
            interviewId: null,
            destinationIds: ['d-1'],
            status: 'completed',
            fileCount: 4,
            totalAudioBytes: 4096,
            zipPartCount: 1,
            deletedFromStorage: true,
            errorMessage: null,
            createdAt: '2026-12-07T09:00:00.000Z',
            completedAt: '2026-12-07T09:01:00.000Z',
          },
        ]}
      />,
    );

    expect(container.querySelector('table')).toBeNull();
    expect(screen.getByText('Riwayat Pengiriman Arsip (1)')).toBeInTheDocument();
    expect(screen.getByText('Selesai')).toBeInTheDocument();
    expect(screen.getByText(/4 file · 4\.00 KB · 1 ZIP · Storage dibersihkan/)).toBeInTheDocument();
  });

  it('renders platform brand logo, Switch + MoreVert menu only on trailing edge, and confirms deletion via menu', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    const onTest = vi.fn();

    const { container } = render(
      <TooltipProvider>
        <DestinationRow
          destination={{
            id: 'dest-1',
            name: 'Discord Riset',
            platform: 'discord_webhook',
            maskedTarget: 'https://discord.com/api/webhooks/...xyz',
            isEnabled: true,
            createdAt: '2026-12-07T08:00:00.000Z',
          }}
          busy={false}
          onToggleEnabled={vi.fn()}
          onTest={onTest}
          onBackup={vi.fn()}
          onDelete={onDelete}
        />
      </TooltipProvider>,
    );

    const logoImg = container.querySelector('img[src="/brands/discord.svg"]');
    expect(logoImg).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Tes Kirim' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Backup' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu saluran Discord Riset' }));
    await user.click(await screen.findByText('Tes kirim'));
    expect(onTest).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Menu saluran Discord Riset' }));
    await user.click(await screen.findByText('Hapus saluran'));
    expect(onDelete).not.toHaveBeenCalled();

    expect(await screen.findByText(/Hapus saluran “Discord Riset”\?/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hapus Saluran' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('renders StorageUsageCard cleanup actions without tooling buttons and DestinationRow MoreVert menus without card pendingCount', async () => {
    const user = userEvent.setup();
    const onBackup = vi.fn();
    const onCancelBackup = vi.fn();

    const { container } = render(
      <TooltipProvider>
        <StorageUsageCard
          stats={{
            storedFileCount: 1,
            storedTotalBytes: 1024,
            unarchivedCompletedCount: 0,
            unarchivedCompletedBytes: 0,
            unarchivedAbandonedCount: 0,
            unarchivedAbandonedBytes: 0,
            unarchivedInProgressCount: 1,
            unarchivedInProgressBytes: 1024,
            archivedStillInStorageCount: 0,
            archivedStillInStorageBytes: 0,
            byProvider: EMPTY_BY_PROVIDER,
          }}
          dbStats={SAMPLE_DB_STATS}
          purging={false}
          onPurgeAlreadyArchived={vi.fn()}
          onOpenPurgeSessions={vi.fn()}
        />
        <DestinationRow
          destination={{
            id: 'dest-1',
            name: 'Discord Riset',
            platform: 'discord_webhook',
            maskedTarget: 'https://discord.com/api/webhooks/...xyz',
            isEnabled: true,
            createdAt: '2026-12-07T08:00:00.000Z',
          }}
          busy={false}
          onEdit={vi.fn()}
          onToggleEnabled={vi.fn()}
          onTest={vi.fn()}
          onBackup={onBackup}
          onDelete={vi.fn()}
        />
        <DestinationRow
          destination={{
            id: 'dest-2',
            name: 'Telegram Klinik',
            platform: 'telegram_bot',
            maskedTarget: 'Chat -100123',
            isEnabled: true,
            createdAt: '2026-12-07T08:00:00.000Z',
          }}
          backupJob={{
            destinationId: 'dest-2',
            status: 'running',
            processedFiles: 3,
            totalFiles: 6,
            batchesSent: 1,
            errorMessage: null,
          }}
          busy={false}
          onEdit={vi.fn()}
          onToggleEnabled={vi.fn()}
          onTest={vi.fn()}
          onBackup={vi.fn()}
          onCancelBackup={onCancelBackup}
          onDelete={vi.fn()}
        />
      </TooltipProvider>,
    );

    expect(container.querySelector('img[src="/brands/telegram.svg"]')).not.toBeNull();
    expect(screen.queryByText(/Wawancara terhubung:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/file siap backup/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cakupan wawancara/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu saluran Discord Riset' }));
    await user.click(await screen.findByText('Backup'));
    expect(onBackup).toHaveBeenCalledTimes(1);

    const progress = screen.getByRole('progressbar', { name: 'Progress backup Telegram Klinik' });
    expect(progress).toHaveAttribute('aria-valuenow', '50');
    expect(screen.getByText('Membackup 3/6 file')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu saluran Telegram Klinik' }));
    await user.click(await screen.findByText('Batalkan backup'));
    expect(onCancelBackup).toHaveBeenCalledTimes(1);
  });

  it('shows pending backup count in BackupConnectorsSection description and opens Edit modal from MoreVert menu', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <WebhookBackupProvider>
          <BackupConnectorsSection
            initialOverview={{
              stats: {
                storedFileCount: 5,
                storedTotalBytes: 5120,
                unarchivedCompletedCount: 3,
                unarchivedCompletedBytes: 3072,
                unarchivedAbandonedCount: 1,
                unarchivedAbandonedBytes: 1024,
                unarchivedInProgressCount: 1,
                unarchivedInProgressBytes: 1024,
                archivedStillInStorageCount: 0,
                archivedStillInStorageBytes: 0,
                byProvider: EMPTY_BY_PROVIDER,
              },
              dbStats: SAMPLE_DB_STATS,
              destinations: [
                {
                  id: 'dest-1',
                  name: 'Discord Riset',
                  platform: 'discord_webhook',
                  maskedTarget: 'https://discord.com/api/webhooks/...xyz',
                  isEnabled: true,
                  meta: { username: 'Bot Riset' },
                  createdAt: '2026-12-07T08:00:00.000Z',
                },
              ],
              batches: [],
              interviews: [
                {
                  id: '11111111-1111-4111-8111-111111111111',
                  slug: 'pasien',
                  title: 'Pengalaman Pasien',
                  description: null,
                  status: 'published',
                  questionCount: 5,
                  estimatedMinutes: 3,
                  sessionCount: 1,
                  completedCount: 1,
                  activeWebhookCount: 1,
                  updatedAt: '2026-12-07T08:00:00.000Z',
                },
              ],
              interviewLinks: [
                {
                  interviewId: '11111111-1111-4111-8111-111111111111',
                  destinationId: 'dest-1',
                  isActive: true,
                },
              ],
              pendingCounts: { 'dest-1': { files: 5, bytes: 5120 } },
            }}
          />
        </WebhookBackupProvider>
      </TooltipProvider>,
    );

    expect(screen.queryByText(/Buka Penyimpanan & Arsip/i)).not.toBeInTheDocument();
    expect(screen.getByText('5 file siap di-backup.')).toBeInTheDocument();
    expect(screen.queryByText('5 file siap backup')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu saluran Discord Riset' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit saluran' }));

    expect(await screen.findByText('Edit Discord Webhook')).toBeInTheDocument();
    expect(screen.getByLabelText(/Label di Aplikasi/i)).toHaveValue('Discord Riset');
    expect(screen.getByLabelText(/Nama Pengirim di Chat/i)).toHaveValue('Bot Riset');
    await user.click(
      screen.getByRole('button', { name: 'Cakupan wawancara: Pengalaman Pasien' }),
    );
    expect(await screen.findByRole('heading', { name: 'Cakupan Wawancara' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Pengalaman Pasien/i })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('defaults ArchiveBatchRunner to Backup Saja when only in_progress recordings exist', () => {
    render(
      <ArchiveBatchRunner
        stats={{
          storedFileCount: 1,
          storedTotalBytes: 1024,
          unarchivedCompletedCount: 0,
          unarchivedCompletedBytes: 0,
          unarchivedAbandonedCount: 0,
          unarchivedAbandonedBytes: 0,
          unarchivedInProgressCount: 1,
          unarchivedInProgressBytes: 1024,
          archivedStillInStorageCount: 0,
          archivedStillInStorageBytes: 0,
          byProvider: EMPTY_BY_PROVIDER,
        }}
        interviews={[]}
        destinations={[
          {
            id: 'dest-1',
            name: 'Discord Riset',
            platform: 'discord_webhook',
            maskedTarget: 'https://discord.com/api/webhooks/...xyz',
            isEnabled: true,
            createdAt: '2026-12-07T08:00:00.000Z',
          },
        ]}
        interviewLinks={[]}
        onBatchFinished={vi.fn()}
      />,
    );

    expect(screen.getByText(/Sertakan rekaman sesi belum selesai \(1 file\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Kirim Backup \(1 Paket\)/i })).toBeEnabled();
  });

  it('never triggers toast.success when 0 sessions or 0 files are purged and omits em dashes in cleanup dialog', () => {
    const successSpy = vi.spyOn(toast, 'success').mockImplementation(() => '');
    const infoSpy = vi.spyOn(toast, 'info').mockImplementation(() => '');

    notifySessionPurgeOutcome({
      deletedSessions: 0,
      deletedAnswers: 0,
      deletedAudioFiles: 0,
      protectedActiveSessionsCount: 1,
    });
    notifyStoragePurgeOutcome({
      deletedCount: 0,
      deletedOrphanCount: 0,
      protectedActiveSessionsCount: 0,
    });

    expect(successSpy).not.toHaveBeenCalled();
    expect(infoSpy).toHaveBeenCalledTimes(2);
    expect(infoSpy.mock.calls[0]?.[0]).toContain('1 sesi masih sedang aktif');

    render(
      <PostBackupCleanupDialog
        event={{
          destinationId: 'd-1',
          destinationName: 'Gdrive arch',
          linkedInterviewIds: [],
          processedFiles: 1,
          batchesSent: 1,
          completedAt: '2026-12-07T16:32:00.000Z',
        }}
        onDismiss={vi.fn()}
        onCleaned={vi.fn()}
      />,
    );

    const dialogTitle = screen.getByRole('heading', { name: /Backup Selesai/i });
    expect(dialogTitle.textContent).not.toContain('—');
    successSpy.mockRestore();
    infoSpy.mockRestore();
  });

  it('shows Hubungkan ulang Google option inside MoreVert menu for google_drive destinations', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <DestinationRow
          destination={{
            id: 'dest-gd-1',
            name: 'Google Drive Klinik',
            platform: 'google_drive',
            maskedTarget: 'Folder: open-question-backup',
            isEnabled: true,
            createdAt: '2026-12-07T08:00:00.000Z',
          }}
          busy={false}
          onToggleEnabled={vi.fn()}
          onTest={vi.fn()}
          onBackup={vi.fn()}
          onDelete={vi.fn()}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu saluran Google Drive Klinik' }));
    expect(await screen.findByText('Hubungkan ulang Google')).toBeInTheDocument();
  });

  it('displays credential mismatch badge and disables Backup/Tes kirim when credentialHealthy=false', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <DestinationRow
          destination={{
            id: 'dest-broken',
            name: 'Backup Legacy',
            platform: 'discord_webhook',
            maskedTarget: 'https://discord.com/api/webhooks/1579...73/****',
            isEnabled: true,
            credentialHealthy: false,
            createdAt: '2026-12-07T08:00:00.000Z',
          }}
          busy={false}
          onToggleEnabled={vi.fn()}
          onTest={vi.fn()}
          onBackup={vi.fn()}
          onDelete={vi.fn()}
        />
      </TooltipProvider>,
    );

    expect(screen.getByText('Kredensial tidak cocok')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Menu saluran Backup Legacy' }));
    const backupItem = await screen.findByRole('menuitem', { name: 'Backup' });
    const testItem = await screen.findByRole('menuitem', { name: 'Tes kirim' });
    expect(backupItem).toHaveAttribute('aria-disabled', 'true');
    expect(testItem).toHaveAttribute('aria-disabled', 'true');
  });

  it('defaults ArchiveBatchRunner to Backup Saja even when completed recordings exist', () => {
    render(
      <ArchiveBatchRunner
        stats={{
          storedFileCount: 5,
          storedTotalBytes: 4096,
          unarchivedCompletedCount: 4,
          unarchivedCompletedBytes: 3072,
          unarchivedAbandonedCount: 0,
          unarchivedAbandonedBytes: 0,
          unarchivedInProgressCount: 0,
          unarchivedInProgressBytes: 0,
          archivedStillInStorageCount: 0,
          archivedStillInStorageBytes: 0,
          byProvider: EMPTY_BY_PROVIDER,
        }}
        interviews={[]}
        destinations={[
          {
            id: 'dest-1',
            name: 'Discord Riset',
            platform: 'discord_webhook',
            maskedTarget: 'https://discord.com/api/webhooks/...xyz',
            isEnabled: true,
            createdAt: '2026-12-07T08:00:00.000Z',
          },
        ]}
        interviewLinks={[]}
        onBatchFinished={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Kirim Backup \(1 Paket\)/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Arsipkan 1 Paket/i })).not.toBeInTheDocument();
  });

  it('expands ArchiveBatchHistory accordion rows to show milestones and error diagnostics', async () => {
    const user = userEvent.setup();
    render(
      <ArchiveBatchHistory
        batches={[
          {
            id: 'batch-1111-2222',
            interviewId: null,
            destinationIds: ['d-1'],
            status: 'failed',
            fileCount: 50,
            totalAudioBytes: 18_000_000,
            zipPartCount: 1,
            deletedFromStorage: false,
            currentStage: 'uploading_destinations',
            errorMessage: 'Gateway timeout saat upload ke Google Drive.',
            milestones: [
              {
                stage: 'downloading_media',
                status: 'done',
                startedAt: '2026-12-14T16:35:09.000Z',
                finishedAt: '2026-12-14T16:35:20.000Z',
                detail: '50 rekaman diunduh',
              },
              {
                stage: 'uploading_destinations',
                status: 'failed',
                startedAt: '2026-12-14T16:35:25.000Z',
                finishedAt: '2026-12-14T16:36:10.000Z',
                detail: 'Timeout pada tujuan arsip',
              },
            ],
            createdAt: '2026-12-14T16:35:09.000Z',
            completedAt: '2026-12-14T16:36:10.000Z',
          },
        ]}
      />,
    );

    const trigger = screen.getByRole('button', { name: /Gagal/i });
    await user.click(trigger);

    expect(await screen.findByText('Mengunduh rekaman & swafoto')).toBeInTheDocument();
    expect(screen.getByText('50 rekaman diunduh')).toBeInTheDocument();
    expect(screen.getByText('Timeout pada tujuan arsip')).toBeInTheDocument();
  });

  it('auto-expands sending batch accordions and applies staggered enter class on milestones', () => {
    const { container } = render(
      <ArchiveBatchHistory
        batches={[
          {
            id: 'batch-sending-live',
            interviewId: null,
            destinationIds: ['d-1'],
            status: 'sending',
            fileCount: 5,
            totalAudioBytes: 5120,
            zipPartCount: 0,
            deletedFromStorage: false,
            currentStage: 'downloading_media',
            errorMessage: null,
            milestones: [
              {
                stage: 'selecting_candidates',
                status: 'done',
                startedAt: '2026-12-15T01:00:00.000Z',
                finishedAt: '2026-12-15T01:00:01.000Z',
                detail: '5 berkas dipilih',
              },
              {
                stage: 'downloading_media',
                status: 'in_progress',
                startedAt: '2026-12-15T01:00:01.000Z',
                finishedAt: null,
                detail: 'Mengunduh 5 rekaman',
              },
            ],
            createdAt: '2026-12-15T01:00:00.000Z',
            completedAt: null,
          },
        ]}
      />,
    );

    expect(screen.getByText('5 berkas dipilih')).toBeVisible();
    expect(screen.getByText('Mengunduh 5 rekaman')).toBeVisible();
    expect(container.querySelectorAll('.complete-morph-enter').length).toBeGreaterThanOrEqual(2);
  });
});
