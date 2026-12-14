'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ActivityIcon,
  ArchiveIcon,
  BellRingIcon,
  CombineIcon,
  MoreVerticalIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  AudioStorageStats,
  QuotaPurgeMenuAction,
  SupabaseDatabaseQuotaStats,
} from '@/entities/answer';
import { useAdminLivePresence } from '@/entities/session';
import { ApiHttpError, type StorageProviderId } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  fetchArchiveOverviewClient,
  fetchStorageConfigClient,
  purgeArchivedStorageClient,
  type AdminStorageConfigDto,
  type ArchiveOverviewData,
} from '../api/archive.client';
import { notifyStoragePurgeOutcome } from '../lib/purge-feedback';
import { useArchiveBatchQueue } from '../model/use-archive-batch-queue';
import type { ArchiveBatchSummary } from '../model/types';
import { ArchiveBatchDialog } from './ArchiveBatchDialog';
import { ArchiveBatchHistory } from './ArchiveBatchHistory';
import { ArchiveMergeDialog } from './ArchiveMergeDialog';
import { PurgeBackedUpSessionsDialog } from './PurgeBackedUpSessionsDialog';
import { StorageDriverConfigCard } from './StorageDriverConfigCard';
import { StorageUsageCard } from './StorageUsageCard';

export interface ArchiveQuotaSlotProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  activeProvider?: StorageProviderId;
  storagePurge: QuotaPurgeMenuAction;
  databasePurge: QuotaPurgeMenuAction;
  onRefresh: () => Promise<void>;
}

export function AdminArchiveConsole({
  initialOverview,
  initialStorageConfig,
  initialStorageError = null,
  isPlatformAdmin = false,
  renderQuotaSection,
}: {
  initialOverview: ArchiveOverviewData;
  initialStorageConfig: AdminStorageConfigDto | null;
  initialStorageError?: string | null;
  isPlatformAdmin?: boolean;
  renderQuotaSection?: (ctx: ArchiveQuotaSlotProps) => ReactNode;
}) {
  const { subscribeDbChanges } = useAdminLivePresence();
  const [overview, setOverview] = useState<ArchiveOverviewData>(initialOverview);
  const [storageConfig, setStorageConfig] = useState<AdminStorageConfigDto | null>(
    initialStorageConfig,
  );
  const [storageError, setStorageError] = useState<string | null>(initialStorageError);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [purgeSessionsModalOpen, setPurgeSessionsModalOpen] = useState(false);
  const [purging, setPurging] = useState(false);

  const refreshOverview = useCallback(async (): Promise<ArchiveOverviewData | null> => {
    try {
      const [next, nextStorage] = await Promise.all([
        fetchArchiveOverviewClient(),
        isPlatformAdmin
          ? fetchStorageConfigClient().catch((err) => {
              setStorageError(
                err instanceof ApiHttpError
                  ? err.message
                  : 'Gagal memuat konfigurasi penyedia penyimpanan.',
              );
              return null;
            })
          : Promise.resolve(null),
      ]);
      setOverview(next);
      if (nextStorage) {
        setStorageConfig(nextStorage);
        setStorageError(null);
      }
      return next;
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang ringkasan arsip.',
      );
      return null;
    }
  }, [isPlatformAdmin]);

  const handleBatchQueued = useCallback((queuedBatch: ArchiveBatchSummary) => {
    setOverview((prev) => ({
      ...prev,
      batches: [queuedBatch, ...prev.batches.filter((item) => item.id !== queuedBatch.id)],
    }));
  }, []);

  const batchQueue = useArchiveBatchQueue({
    stats: overview.stats,
    interviews: overview.interviews,
    destinations: overview.destinations,
    interviewLinks: overview.interviewLinks,
    batches: overview.batches,
    onRefreshOverview: refreshOverview,
    onBatchQueued: handleBatchQueued,
  });

  useEffect(
    () => subscribeDbChanges(() => void refreshOverview()),
    [refreshOverview, subscribeDbChanges],
  );

  async function handlePurgeArchived() {
    setPurging(true);
    try {
      const res = await purgeArchivedStorageClient();
      notifyStoragePurgeOutcome(res);
      await refreshOverview();
    } catch (error) {
      const message =
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal menghapus file yang sudah terarsipkan.';
      toast.error(message);
    } finally {
      setPurging(false);
    }
  }

  const hasEnabledDestination = overview.destinations.some((d) => d.isEnabled);
  const readyArchiveCount =
    overview.stats.unarchivedCompletedCount + overview.stats.unarchivedAbandonedCount;
  const totalUnarchivedCount = readyArchiveCount + overview.stats.unarchivedInProgressCount;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Penyimpanan &amp; Arsip Audio</h1>
          <p className="text-sm text-muted-foreground">
            {isPlatformAdmin
              ? 'Agregat kapasitas seluruh tenant, driver penyimpanan aktif (R2 / Supabase), dan arsip.'
              : 'Pantau kapasitas media workspace Anda, jalankan backup webhook, dan kelola arsip.'}
          </p>
        </div>

        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="shrink-0"
                      aria-label="Menu utilitas penyimpanan dan arsip"
                    />
                  }
                />
              }
            >
              <MoreVerticalIcon className="size-4" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>Utilitas penyimpanan &amp; arsip</TooltipContent>
          </Tooltip>

          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem
              disabled={!hasEnabledDestination || totalUnarchivedCount === 0}
              onClick={() => setArchiveModalOpen(true)}
            >
              <ArchiveIcon aria-hidden="true" />
              {readyArchiveCount > 0
                ? `Backup & Arsipkan Rekaman (${readyArchiveCount})`
                : overview.stats.unarchivedInProgressCount > 0
                  ? `Backup Rekaman Berjalan (${overview.stats.unarchivedInProgressCount})`
                  : 'Backup & Arsipkan Rekaman'}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setMergeModalOpen(true)}>
              <CombineIcon aria-hidden="true" />
              Gabungkan ZIP Bagian
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem render={<Link href={PAGE_ROUTES.ADMIN_CONNECTORS} />}>
              <BellRingIcon aria-hidden="true" />
              {hasEnabledDestination ? 'Konektor Backup & STT' : 'Hubungkan Saluran Backup'}
            </DropdownMenuItem>
            {isPlatformAdmin ? (
              <DropdownMenuItem render={<Link href={PAGE_ROUTES.ADMIN_SYSTEM} />}>
                <ActivityIcon aria-hidden="true" />
                Pemantauan Sistem &amp; Keepalive
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isPlatformAdmin ? (
        <StorageDriverConfigCard
          config={storageConfig}
          loadError={storageError}
          onUpdated={(next) => {
            setStorageConfig(next);
            setStorageError(null);
          }}
        />
      ) : null}

      <StorageUsageCard
        stats={overview.stats}
        dbStats={overview.dbStats}
        activeProvider={storageConfig?.activeProvider}
        purging={purging}
        onPurgeAlreadyArchived={() => void handlePurgeArchived()}
        onOpenPurgeSessions={() => setPurgeSessionsModalOpen(true)}
        renderQuotaGrid={
          renderQuotaSection
            ? (gridProps) =>
                renderQuotaSection({
                  ...gridProps,
                  onRefresh: async () => {
                    await refreshOverview();
                  },
                })
            : undefined
        }
      />

      <ArchiveBatchHistory
        batches={overview.batches}
        emptyAction={
          hasEnabledDestination && totalUnarchivedCount > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="default"
              className="max-md:min-h-11"
              onClick={() => setArchiveModalOpen(true)}
            >
              <ArchiveIcon data-icon="inline-start" aria-hidden="true" />
              Kirim Arsip Sekarang
            </Button>
          ) : !hasEnabledDestination ? (
            <Button
              render={<Link href={PAGE_ROUTES.ADMIN_CONNECTORS} />}
              nativeButton={false}
              variant="outline"
              size="default"
              className="max-md:min-h-11"
            >
              <BellRingIcon data-icon="inline-start" aria-hidden="true" />
              Hubungkan Saluran Backup
            </Button>
          ) : undefined
        }
      />

      <ArchiveBatchDialog
        open={archiveModalOpen}
        onOpenChange={setArchiveModalOpen}
        stats={overview.stats}
        interviews={overview.interviews}
        destinations={overview.destinations}
        interviewLinks={overview.interviewLinks}
        onBatchFinished={refreshOverview}
        queue={batchQueue}
      />

      <PurgeBackedUpSessionsDialog
        open={purgeSessionsModalOpen}
        onOpenChange={setPurgeSessionsModalOpen}
        dbStats={overview.dbStats}
        onPurged={async () => {
          await refreshOverview();
        }}
      />

      <ArchiveMergeDialog open={mergeModalOpen} onOpenChange={setMergeModalOpen} />
    </div>
  );
}
