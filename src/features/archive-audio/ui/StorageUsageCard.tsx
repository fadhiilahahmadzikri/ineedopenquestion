'use client';

import { useState, type ComponentType } from 'react';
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
import { formatBytes } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { GroupedSection } from '@/shared/ui/grouped-list';
import { Spinner } from '@/shared/ui/spinner';

interface StorageUsageCardProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  purging: boolean;
  onPurgeAlreadyArchived: () => void;
  onOpenPurgeSessions: () => void;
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
  purging,
  onPurgeAlreadyArchived,
  onOpenPurgeSessions,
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

  return (
    <div className="space-y-6">
      <GroupedSection
        title="Ringkasan Kuota Supabase"
        description="Pemakaian kapasitas Storage bucket audio dan Postgres database pada project Supabase."
      >
        <SupabaseQuotaKpiGrid
          stats={stats}
          dbStats={dbStats}
          storageAction={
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
            ) : null
          }
          databaseAction={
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
          }
        />
      </GroupedSection>

      <GroupedSection
        title="Status File & Sesi"
        description="Sebaran status rekaman audio di storage dan sesi wawancara yang memenuhi syarat pembersihan."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpiItems.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.label} size="sm">
                <CardHeader className="pb-0">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    {item.label}
                  </CardTitle>
                  <CardAction>
                    <div className="flex size-8 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground">
                      <Icon className="size-4" aria-hidden="true" />
                    </div>
                  </CardAction>
                </CardHeader>
                <CardContent className="space-y-0.5 pt-1">
                  <p className="text-lg font-semibold tracking-tight tabular-nums text-foreground">
                    {item.value}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">{item.detail}</p>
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
        description={`${stats.archivedStillInStorageCount} file rekaman di bucket Supabase Storage yang sudah ter-backup akan dihapus permanen. Data transkrip dan sesi di database tetap tersimpan.`}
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
