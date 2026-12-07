'use client';

import { HardDriveIcon, Trash2Icon } from 'lucide-react';
import type { AudioStorageStats } from '@/entities/answer';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import { Spinner } from '@/shared/ui/spinner';

interface StorageUsageCardProps {
  stats: AudioStorageStats;
  purging: boolean;
  onPurgeAlreadyArchived: () => void;
}

export function StorageUsageCard({
  stats,
  purging,
  onPurgeAlreadyArchived,
}: StorageUsageCardProps) {
  const quotaPct = Math.min(
    100,
    Math.round((stats.storedTotalBytes / ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES) * 1000) / 10,
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDriveIcon className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">Kapasitas Penyimpanan Audio</CardTitle>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {formatBytes(stats.storedTotalBytes)} /{' '}
            {formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)} ({quotaPct}%)
          </span>
        </div>
        <CardDescription>
          Batas penyimpanan gratis adalah 1 GB. Transkrip teks jawaban tetap aman tersimpan selamanya
          meskipun rekaman suara dihapus setelah diarsipkan.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Progress value={quotaPct} />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Total Tersimpan</p>
            <p className="mt-1 text-sm font-semibold">
              {stats.storedFileCount} file ({formatBytes(stats.storedTotalBytes)})
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Siap Diarsip (Selesai)</p>
            <p className="mt-1 text-sm font-semibold">
              {stats.unarchivedCompletedCount} file ({formatBytes(stats.unarchivedCompletedBytes)})
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Tidak Dilanjutkan</p>
            <p className="mt-1 text-sm font-semibold">
              {stats.unarchivedAbandonedCount} file ({formatBytes(stats.unarchivedAbandonedBytes)})
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Sedang Berjalan</p>
            <p className="mt-1 text-sm font-semibold">
              {stats.unarchivedInProgressCount} file ({formatBytes(stats.unarchivedInProgressBytes)})
            </p>
          </div>
        </div>

        {stats.archivedStillInStorageCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
            <div className="text-xs text-muted-foreground">
              Ada{' '}
              <span className="font-medium text-foreground">
                {stats.archivedStillInStorageCount}
              </span>{' '}
              file ({formatBytes(stats.archivedStillInStorageBytes)}) yang sudah pernah dikirim ke
              arsip tetapi masih menempati ruang penyimpanan.
            </div>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={purging}
              onClick={onPurgeAlreadyArchived}
            >
              {purging ? <Spinner className="size-3.5" /> : <Trash2Icon data-icon="inline-start" />}
              Hapus File yang Sudah Terarsip
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
