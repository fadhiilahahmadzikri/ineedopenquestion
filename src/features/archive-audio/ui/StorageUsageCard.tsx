'use client';

import { useState, type ComponentType, type ReactNode } from 'react';
import {
  ArchiveIcon,
  CheckCircle2Icon,
  DatabaseIcon,
  HardDriveIcon,
  Trash2Icon,
} from 'lucide-react';
import {
  SupabaseQuotaKpiGrid,
  type AudioStorageStats,
  type SupabaseDatabaseQuotaStats,
} from '@/entities/answer';
import type { StorageProviderId } from '@/shared/api';
import { formatBytes } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { GroupedSection } from '@/shared/ui/grouped-list';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';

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
    storageAction: ReactNode;
    databaseAction: ReactNode;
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

  const storageActionNode =
    stats.archivedStillInStorageCount > 0 ? (
      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={purging}
        onClick={() => setConfirmCleanupOpen(true)}
      >
        {purging ? (
          <Spinner className="size-3.5" />
        ) : (
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
        )}
        Bersihkan {stats.archivedStillInStorageCount} File Terarsip
      </Button>
    ) : null;

  const databaseActionNode = (
    <Button
      type="button"
      variant="destructive"
      size="sm"
      disabled={dbStats.purgeableBackedUpSessionsCount === 0}
      onClick={onOpenPurgeSessions}
    >
      <Trash2Icon data-icon="inline-start" aria-hidden="true" />
      Purge Sesi Ter-backup ({dbStats.purgeableBackedUpSessionsCount})
    </Button>
  );

  return (
    <div className="space-y-6">
      {renderQuotaGrid ? (
        renderQuotaGrid({
          stats,
          dbStats,
          activeProvider,
          storageAction: storageActionNode,
          databaseAction: databaseActionNode,
        })
      ) : (
        <SupabaseQuotaKpiGrid
          stats={stats}
          dbStats={dbStats}
          activeProvider={activeProvider}
          storageAction={storageActionNode}
          databaseAction={databaseActionNode}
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
                <CardContent className="flex items-start gap-3 p-3.5">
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
        onConfirm={() => {
          setConfirmCleanupOpen(false);
          onPurgeAlreadyArchived();
        }}
      />
    </div>
  );
}
