'use client';

import Link from 'next/link';
import { ArchiveIcon, HardDriveIcon, Trash2Icon } from 'lucide-react';
import type { AudioStorageStats } from '@/entities/answer';
import { ARCHIVE_LIMITS, PAGE_ROUTES } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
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
  const archivableCount = stats.unarchivedCompletedCount + stats.unarchivedAbandonedCount;

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDriveIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <CardTitle className="text-base">Kapasitas Penyimpanan Audio</CardTitle>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {formatBytes(stats.storedTotalBytes)} /{' '}
            {formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)} ({quotaPct}%)
          </span>
        </div>
        <CardDescription>
          Batas penyimpanan gratis adalah 1 GB. Transkrip teks tetap aman tersimpan selamanya
          meski file suara dihapus setelah diarsipkan.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <Progress value={quotaPct} />

        {stats.storedFileCount === 0 ? (
          <Empty className="border py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HardDriveIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Penyimpanan bersih</EmptyTitle>
              <EmptyDescription>
                Belum ada rekaman suara baru yang tersimpan untuk diarsipkan.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
              <span>
                Tersimpan:{' '}
                <strong className="text-foreground">
                  {stats.storedFileCount} file ({formatBytes(stats.storedTotalBytes)})
                </strong>
              </span>
              {stats.unarchivedCompletedCount > 0 ? (
                <span>
                  Siap diarsip:{' '}
                  <strong className="text-foreground">
                    {stats.unarchivedCompletedCount} file (
                    {formatBytes(stats.unarchivedCompletedBytes)})
                  </strong>
                </span>
              ) : null}
              {stats.unarchivedAbandonedCount > 0 ? (
                <span>
                  Tidak dilanjutkan:{' '}
                  <strong className="text-foreground">{stats.unarchivedAbandonedCount} file</strong>
                </span>
              ) : null}
              {stats.unarchivedInProgressCount > 0 ? (
                <span>
                  Sedang berlangsung:{' '}
                  <strong className="text-foreground">
                    {stats.unarchivedInProgressCount} file
                  </strong>
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {archivableCount > 0 ? (
                hasEnabledDestination ? (
                  <Button type="button" onClick={onOpenArchiveModal}>
                    <ArchiveIcon data-icon="inline-start" aria-hidden="true" />
                    Arsipkan Rekaman ({archivableCount})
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
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
