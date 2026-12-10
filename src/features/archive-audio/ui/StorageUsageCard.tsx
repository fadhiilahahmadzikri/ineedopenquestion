'use client';

import { useState, type ComponentType, type ReactNode } from 'react';
import {
  ArchiveIcon,
  CheckCircle2Icon,
  DatabaseIcon,
  HardDriveIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  SupabaseQuotaKpiGrid,
  type AudioStorageStats,
  type QuotaPurgeMenuAction,
  type SupabaseDatabaseQuotaStats,
} from '@/entities/answer';
import { downloadSessionsBackupZip } from '@/entities/session';
import type { StorageProviderId } from '@/shared/api';
import { formatBytes } from '@/shared/lib/utils';
import { Card, CardContent } from '@/shared/ui/card';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { GroupedSection } from '@/shared/ui/grouped-list';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';

interface StorageUsageCardProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  activeProvider?: StorageProviderId;
  purging: boolean;
  onPurgeAlreadyArchived: () => void;
  onOpenPurgeSessions: () => void;
  renderQuotaGrid?: (props: {
    stats: AudioStorageStats;
    dbStats: SupabaseDatabaseQuotaStats;
    activeProvider?: StorageProviderId;
    storagePurge: QuotaPurgeMenuAction;
    databasePurge: QuotaPurgeMenuAction;
  }) => ReactNode;
}

interface StatusKpiItem {
  label: string;
  value: string;
  detail: string;
  icon: ComponentType<{ className?: string }>;
}

export function StorageUsageCard({
  stats,
  dbStats,
  activeProvider,
  purging,
  onPurgeAlreadyArchived,
  onOpenPurgeSessions,
  renderQuotaGrid,
}: StorageUsageCardProps) {
  const [confirmCleanupOpen, setConfirmCleanupOpen] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  async function handleBackupBeforeCleanup() {
    setBackingUp(true);
    try {
      await downloadSessionsBackupZip({
        filenamePrefix: `backup-audio-terarsip-${new Date().toISOString().slice(0, 10)}`,
      });
      setConfirmCleanupOpen(false);
      onPurgeAlreadyArchived();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Gagal membuat backup lokal: ${err.message}`
          : 'Gagal mengunduh file backup sebelum membersihkan storage.',
      );
    } finally {
      setBackingUp(false);
    }
  }
  const readyArchiveCount = stats.unarchivedCompletedCount + stats.unarchivedAbandonedCount;
  const readyArchiveBytes = stats.unarchivedCompletedBytes + stats.unarchivedAbandonedBytes;

  const kpiItems: StatusKpiItem[] = [
    {
      label: 'Total File Audio',
      value: `${stats.storedFileCount} file`,
      detail: formatBytes(stats.storedTotalBytes),
      icon: HardDriveIcon,
    },
    {
      label: 'Siap Diarsipkan',
      value: `${readyArchiveCount} file`,
      detail:
        stats.unarchivedInProgressCount > 0
          ? `${formatBytes(readyArchiveBytes)} · ${stats.unarchivedInProgressCount} berjalan`
          : formatBytes(readyArchiveBytes),
      icon: ArchiveIcon,
    },
    {
      label: 'Sudah Terarsip',
      value: `${stats.archivedStillInStorageCount} file`,
      detail: formatBytes(stats.archivedStillInStorageBytes),
      icon: CheckCircle2Icon,
    },
    {
      label: 'Siap Di-purge (DB)',
      value: `${dbStats.purgeableBackedUpSessionsCount} sesi`,
      detail: `${dbStats.purgeableBackedUpAnswersCount} jawaban ter-backup`,
      icon: DatabaseIcon,
    },
  ];

  const storagePurge: QuotaPurgeMenuAction = {
    count: stats.archivedStillInStorageCount,
    pending: purging,
    onTrigger: () => setConfirmCleanupOpen(true),
  };

  const databasePurge: QuotaPurgeMenuAction = {
    count: dbStats.purgeableBackedUpSessionsCount,
    onTrigger: onOpenPurgeSessions,
  };

  return (
    <div className="space-y-6">
      {renderQuotaGrid ? (
        renderQuotaGrid({
          stats,
          dbStats,
          activeProvider,
          storagePurge,
          databasePurge,
        })
      ) : (
        <SupabaseQuotaKpiGrid
          stats={stats}
          dbStats={dbStats}
          activeProvider={activeProvider}
          storagePurge={storagePurge}
          databasePurge={databasePurge}
        />
      )}

      <GroupedSection
        title="Status File & Sesi"
        description="Sebaran status rekaman audio di storage dan sesi wawancara yang memenuhi syarat pembersihan."
      >
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
          {kpiItems.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.label} size="sm">
                <CardContent className="flex items-start gap-3 px-(--section-card-px) py-3.5">
                  <SkeuomorphicShelter size="sm">
                    <Icon className="size-4" aria-hidden="true" />
                  </SkeuomorphicShelter>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                    <p className="text-lg font-semibold tracking-tight tabular-nums text-foreground">
                      {item.value}
                    </p>
                    <p className="truncate text-xs tabular-nums text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </GroupedSection>

      <ConfirmActionDialog
        open={confirmCleanupOpen}
        onOpenChange={setConfirmCleanupOpen}
        title="Kosongkan file audio terarsip?"
        description={`${stats.archivedStillInStorageCount} file rekaman di object storage yang sudah ter-backup akan dihapus permanen. Data transkrip dan sesi di database tetap tersimpan.`}
        confirmLabel="Bersihkan Storage"
        pendingLabel="Membersihkan..."
        variant="destructive"
        pending={purging}
        backupAction={{
          label: 'Backup & Bersihkan',
          pendingLabel: 'Membackup...',
          pending: backingUp,
          onConfirmWithBackup: handleBackupBeforeCleanup,
        }}
        onConfirm={() => {
          setConfirmCleanupOpen(false);
          onPurgeAlreadyArchived();
        }}
      />
    </div>
  );
}
