'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  SupabaseQuotaKpiGrid,
  type AudioStorageStats,
  type QuotaMediaCategoryPurgeTarget,
  type QuotaPurgeMenuAction,
  type SupabaseDatabaseQuotaStats,
} from '@/entities/answer';
import { downloadSessionsBackupZip } from '@/entities/session';
import { notifyStoragePurgeOutcome, purgeArchivedStorageClient } from '@/features/archive-audio';
import { DatabaseInspectorDialog } from '@/features/manage-database';
import { StorageDriverObjectsDialog } from '@/features/manage-storage-objects';
import { ApiHttpError, type StorageProviderId } from '@/shared/api';
import { formatBytes } from '@/shared/lib/utils';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';

interface QuotaCapacityBoardProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  activeProvider?: StorageProviderId;
  storagePurge?: QuotaPurgeMenuAction;
  databasePurge?: QuotaPurgeMenuAction;
  showTableBreakdown?: boolean;
  /** Only platform Master Admins may open storage buckets and raw SQL database managers. */
  isPlatformAdmin?: boolean;
  onDataMutated?: () => void | Promise<void>;
}

const PROVIDER_TITLES: Record<StorageProviderId, string> = {
  r2: 'Cloudflare R2 Storage',
  supabase: 'Supabase Storage',
};

export function QuotaCapacityBoard({
  stats,
  dbStats,
  activeProvider,
  storagePurge,
  databasePurge,
  showTableBreakdown = true,
  isPlatformAdmin = true,
  onDataMutated,
}: QuotaCapacityBoardProps) {
  const [activeStorageProvider, setActiveStorageProvider] = useState<StorageProviderId | null>(null);
  const [dbInspectorOpen, setDbInspectorOpen] = useState(false);
  const [pendingCategoryPurge, setPendingCategoryPurge] =
    useState<QuotaMediaCategoryPurgeTarget | null>(null);
  const [purgingCategory, setPurgingCategory] = useState(false);
  const [backingUpCategory, setBackingUpCategory] = useState(false);
  const [driverRefreshKey, setDriverRefreshKey] = useState(0);

  const selectedProviderStats = activeStorageProvider
    ? stats.byProvider[activeStorageProvider]
    : undefined;
  const selectedProviderBytes = selectedProviderStats?.totalBytes ?? 0;

  const purgingMediaKey =
    purgingCategory && pendingCategoryPurge
      ? `${pendingCategoryPurge.provider}:${pendingCategoryPurge.mediaCategory}`
      : null;

  async function executeCategoryPurge(target: QuotaMediaCategoryPurgeTarget, withBackup: boolean) {
    if (withBackup) {
      setBackingUpCategory(true);
      try {
        await downloadSessionsBackupZip({
          filenamePrefix: `backup-${target.provider}-${target.mediaCategory}-${new Date().toISOString().slice(0, 10)}`,
          fallbackJsonFilename: `backup-${target.provider}-${target.mediaCategory}.json`,
          fallbackData: target,
        });
      } catch (err) {
        setBackingUpCategory(false);
        toast.error(
          err instanceof Error
            ? `Gagal mengunduh backup sebelum purge: ${err.message}`
            : 'Gagal mengunduh file backup sebelum purge media.',
        );
        return;
      } finally {
        setBackingUpCategory(false);
      }
    }

    setPurgingCategory(true);
    try {
      const res = await purgeArchivedStorageClient({
        provider: target.provider,
        mediaCategory: target.mediaCategory,
      });
      notifyStoragePurgeOutcome(res, {
        storageLabel: PROVIDER_TITLES[target.provider],
        mediaLabel: target.mediaCategory === 'audio' ? 'rekaman audio' : 'foto selfie',
      });
      setPendingCategoryPurge(null);
      setDriverRefreshKey((k) => k + 1);
      await onDataMutated?.();
    } catch (err) {
      toast.error(
        err instanceof ApiHttpError
          ? err.message
          : 'Gagal membersihkan kategori media dari penyimpanan.',
      );
    } finally {
      setPurgingCategory(false);
    }
  }

  const categoryLabel =
    pendingCategoryPurge?.mediaCategory === 'audio' ? 'rekaman audio' : 'foto selfie';
  const providerTitle = pendingCategoryPurge
    ? PROVIDER_TITLES[pendingCategoryPurge.provider]
    : '';

  return (
    <>
      <SupabaseQuotaKpiGrid
        stats={stats}
        dbStats={dbStats}
        activeProvider={activeProvider}
        storagePurge={storagePurge}
        databasePurge={databasePurge}
        showTableBreakdown={showTableBreakdown && isPlatformAdmin}
        onPurgeMediaCategory={setPendingCategoryPurge}
        purgingMediaKey={purgingMediaKey}
        onInspectDetail={
          isPlatformAdmin
            ? (kind) => {
                if (kind === 'database') {
                  setDbInspectorOpen(true);
                  return;
                }
                setActiveStorageProvider(kind);
              }
            : undefined
        }
      />

      {isPlatformAdmin ? (
        <>
          <StorageDriverObjectsDialog
            provider={activeStorageProvider}
            activeProvider={activeProvider}
            usedBytes={selectedProviderBytes}
            providerStats={selectedProviderStats}
            purgingMediaKey={purgingMediaKey}
            refreshKey={driverRefreshKey}
            onPurgeCategory={setPendingCategoryPurge}
            onOpenChange={(open) => {
              if (!open) setActiveStorageProvider(null);
            }}
            onMutated={onDataMutated}
          />

          <DatabaseInspectorDialog
            open={dbInspectorOpen}
            dbStats={dbStats}
            onOpenChange={setDbInspectorOpen}
            onMutated={onDataMutated}
          />
        </>
      ) : null}

      <ConfirmActionDialog
        open={pendingCategoryPurge !== null}
        onOpenChange={(open) => {
          if (!open && !purgingCategory && !backingUpCategory) {
            setPendingCategoryPurge(null);
          }
        }}
        title={`Purge semua ${categoryLabel} di ${providerTitle}?`}
        description={
          pendingCategoryPurge
            ? `Sebanyak ${pendingCategoryPurge.fileCount} ${categoryLabel} (${formatBytes(pendingCategoryPurge.bytes)}) pada ${providerTitle} akan dihapus permanen dan tautan medianya dilepas dari database. Transkrip dan jawaban teks tetap aman.`
            : undefined
        }
        confirmLabel="Hapus Permanen"
        pendingLabel="Menghapus..."
        variant="destructive"
        pending={purgingCategory}
        backupAction={{
          label: 'Backup & Hapus',
          pendingLabel: 'Membackup...',
          pending: backingUpCategory,
          onConfirmWithBackup: () =>
            pendingCategoryPurge ? executeCategoryPurge(pendingCategoryPurge, true) : undefined,
        }}
        onConfirm={() =>
          pendingCategoryPurge ? executeCategoryPurge(pendingCategoryPurge, false) : undefined
        }
      />
    </>
  );
}
