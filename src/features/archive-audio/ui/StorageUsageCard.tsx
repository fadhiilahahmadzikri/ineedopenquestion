'use client';

import Link from 'next/link';
import { ArchiveIcon, HardDriveIcon, Trash2Icon } from 'lucide-react';
import type { AudioStorageStats } from '@/entities/answer';
import { ARCHIVE_LIMITS, PAGE_ROUTES } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Progress } from '@/shared/ui/progress';
import { Spinner } from '@/shared/ui/spinner';

interface StorageUsageCardProps {
  stats: AudioStorageStats;
  hasEnabledDestination: boolean;
  purging: boolean;
  onOpenArchiveModal: () => void;
  onPurgeAlreadyArchived: () => void;
}

export function StorageUsageCard({
  stats,
  hasEnabledDestination,
  purging,
  onOpenArchiveModal,
  onPurgeAlreadyArchived,
}: StorageUsageCardProps) {
  const quotaPct = Math.min(
    100,
    Math.round((stats.storedTotalBytes / ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES) * 1000) / 10,
  );
  const readyArchiveCount = stats.unarchivedCompletedCount + stats.unarchivedAbandonedCount;
  const totalUnarchivedCount = readyArchiveCount + stats.unarchivedInProgressCount;
  const hasActions = totalUnarchivedCount > 0 || stats.archivedStillInStorageCount > 0;

  return (
    <GroupedSection
      title="Kapasitas Penyimpanan Audio"
      description="Batas penyimpanan gratis adalah 1 GB. Transkrip teks tetap aman tersimpan meski file audio dibersihkan."
      action={
        <span className="font-mono text-xs text-muted-foreground">
          {formatBytes(stats.storedTotalBytes)} /{' '}
          {formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)} ({quotaPct}%)
        </span>
      }
    >
      <GroupedList>
        <GroupedListItem className="space-y-3.5">
          <Progress value={quotaPct} aria-label={`Penggunaan penyimpanan ${quotaPct}%`} />

          {stats.storedFileCount === 0 ? (
            <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
              <HardDriveIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>Penyimpanan bersih. Belum ada rekaman suara baru untuk diarsipkan.</span>
            </div>
          ) : (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>
                Tersimpan:{' '}
                <strong className="font-medium text-foreground">
                  {stats.storedFileCount} file ({formatBytes(stats.storedTotalBytes)})
                </strong>
              </span>
              {stats.unarchivedCompletedCount > 0 ? (
                <>
                  <span>·</span>
                  <span>
                    Siap diarsip:{' '}
                    <strong className="font-medium text-foreground">
                      {stats.unarchivedCompletedCount} file (
                      {formatBytes(stats.unarchivedCompletedBytes)})
                    </strong>
                  </span>
                </>
              ) : null}
              {stats.unarchivedAbandonedCount > 0 ? (
                <>
                  <span>·</span>
                  <span>Tidak dilanjutkan: {stats.unarchivedAbandonedCount} file</span>
                </>
              ) : null}
              {stats.unarchivedInProgressCount > 0 ? (
                <>
                  <span>·</span>
                  <span>Sedang berlangsung: {stats.unarchivedInProgressCount} file</span>
                </>
              ) : null}
            </p>
          )}
        </GroupedListItem>

        {hasActions ? (
          <GroupedListItem className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {totalUnarchivedCount > 0 ? (
                hasEnabledDestination ? (
                  <Button type="button" onClick={onOpenArchiveModal}>
                    <ArchiveIcon data-icon="inline-start" aria-hidden="true" />
                    {readyArchiveCount > 0
                      ? `Backup & Arsipkan Rekaman (${readyArchiveCount})`
                      : `Backup Rekaman Berjalan (${stats.unarchivedInProgressCount})`}
                  </Button>
                ) : (
                  <Button
                    render={<Link href={PAGE_ROUTES.ADMIN_WEBHOOKS} />}
                    nativeButton={false}
                    variant="outline"
                  >
                    Hubungkan Saluran Webhook Terlebih Dahulu
                  </Button>
                )
              ) : null}
            </div>

            {stats.archivedStillInStorageCount > 0 ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={purging}
                onClick={onPurgeAlreadyArchived}
              >
                {purging ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                )}
                Bersihkan {stats.archivedStillInStorageCount} File Terarsip
              </Button>
            ) : null}
          </GroupedListItem>
        ) : null}
      </GroupedList>
    </GroupedSection>
  );
}
