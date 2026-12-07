'use client';

import Link from 'next/link';
import {
  AlertTriangleIcon,
  ArchiveIcon,
  CombineIcon,
  DatabaseIcon,
  HardDriveIcon,
  Trash2Icon,
} from 'lucide-react';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '@/entities/answer';
import { ARCHIVE_LIMITS, PAGE_ROUTES } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Progress } from '@/shared/ui/progress';
import { Spinner } from '@/shared/ui/spinner';

interface StorageUsageCardProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  hasEnabledDestination: boolean;
  purging: boolean;
  onOpenArchiveModal: () => void;
  onPurgeAlreadyArchived: () => void;
  onOpenPurgeSessions: () => void;
  onOpenMergeModal: () => void;
}

function getQuotaAlertLevel(pct: number): 'critical' | 'warn' | null {
  if (pct >= ARCHIVE_LIMITS.QUOTA_CRITICAL_PCT) return 'critical';
  if (pct >= ARCHIVE_LIMITS.QUOTA_WARN_PCT) return 'warn';
  return null;
}

export function StorageUsageCard({
  stats,
  dbStats,
  hasEnabledDestination,
  purging,
  onOpenArchiveModal,
  onPurgeAlreadyArchived,
  onOpenPurgeSessions,
  onOpenMergeModal,
}: StorageUsageCardProps) {
  const storagePct = Math.min(
    100,
    Math.round((stats.storedTotalBytes / ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES) * 1000) / 10,
  );
  const dbPct = Math.min(
    100,
    Math.round((dbStats.databaseBytes / dbStats.quotaBytes) * 1000) / 10,
  );
  const storageAlert = getQuotaAlertLevel(storagePct);
  const dbAlert = getQuotaAlertLevel(dbPct);
  const readyArchiveCount = stats.unarchivedCompletedCount + stats.unarchivedAbandonedCount;
  const totalUnarchivedCount = readyArchiveCount + stats.unarchivedInProgressCount;

  return (
    <div className="space-y-6">
      <GroupedSection
        title="Kapasitas Supabase Storage (interview-audio)"
        description="Batas Supabase Storage gratis adalah 1 GB. Kosongkan file suara setelah terkirim agar kuota audio tetap lega."
        action={
          <span className="font-mono text-xs text-muted-foreground">
            {formatBytes(stats.storedTotalBytes)} /{' '}
            {formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)} ({storagePct}%)
          </span>
        }
      >
        <GroupedList>
          <GroupedListItem className="space-y-3.5">
            <Progress value={storagePct} aria-label={`Penggunaan Supabase Storage ${storagePct}%`} />

            {storageAlert ? (
              <Alert variant={storageAlert === 'critical' ? 'destructive' : 'default'}>
                <AlertTriangleIcon aria-hidden="true" />
                <AlertDescription className="text-xs">
                  {storageAlert === 'critical'
                    ? `Supabase Storage hampir penuh (${storagePct}%). Segera backup & bersihkan file terarsip.`
                    : `Penggunaan Supabase Storage mencapai ${storagePct}%. Pertimbangkan untuk backup dan mengosongkan file lama.`}
                </AlertDescription>
              </Alert>
            ) : null}

            {stats.storedFileCount === 0 ? (
              <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                <HardDriveIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>Supabase Storage bersih. Belum ada rekaman suara baru untuk diarsipkan.</span>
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
                    <span>Belum selesai: {stats.unarchivedInProgressCount} file</span>
                  </>
                ) : null}
              </p>
            )}
          </GroupedListItem>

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

              <Button type="button" variant="outline" size="sm" onClick={onOpenMergeModal}>
                <CombineIcon data-icon="inline-start" aria-hidden="true" />
                Gabungkan ZIP Bagian
              </Button>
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
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Kapasitas Supabase Postgres Database"
        description="Batas database gratis adalah 500 MB. Gunakan purge sesi ter-backup setelah arsip Excel/JSON dan audio tersimpan."
        action={
          <span className="font-mono text-xs text-muted-foreground">
            {formatBytes(dbStats.databaseBytes)} / {formatBytes(dbStats.quotaBytes)} ({dbPct}%)
          </span>
        }
      >
        <GroupedList>
          <GroupedListItem className="space-y-3.5">
            <Progress value={dbPct} aria-label={`Penggunaan Supabase Postgres ${dbPct}%`} />

            {dbAlert ? (
              <Alert variant={dbAlert === 'critical' ? 'destructive' : 'default'}>
                <AlertTriangleIcon aria-hidden="true" />
                <AlertDescription className="text-xs">
                  {dbAlert === 'critical'
                    ? `Supabase Postgres Database hampir penuh (${dbPct}%). Segera purge sesi ter-backup.`
                    : `Supabase Postgres Database mencapai ${dbPct}% dari batas gratis 500 MB.`}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-1.5 text-xs text-muted-foreground">
              <p>
                Data aplikasi (<code>public</code>):{' '}
                <strong className="font-medium text-foreground">
                  {formatBytes(dbStats.publicSchemaBytes)}
                </strong>{' '}
                · Sistem PostgreSQL/Supabase:{' '}
                <strong className="font-medium text-foreground">
                  {formatBytes(dbStats.systemOverheadBytes)}
                </strong>{' '}
                (tidak berkurang saat purge)
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <DatabaseIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  Siap di-purge (sudah ter-backup / kosong):{' '}
                  <strong className="font-medium text-foreground">
                    {dbStats.purgeableBackedUpSessionsCount} sesi (
                    {dbStats.purgeableBackedUpAnswersCount} jawaban)
                  </strong>
                </span>
                {dbStats.activeLiveSessionsCount > 0 ? (
                  <span>
                    · {dbStats.activeLiveSessionsCount} sesi aktif dilindungi
                  </span>
                ) : null}
                {dbStats.tableSizes.slice(0, 3).map((tbl) => (
                  <span key={tbl.tableName} className="font-mono">
                    · {tbl.tableName}: {formatBytes(tbl.totalBytes)}
                  </span>
                ))}
              </div>
            </div>
          </GroupedListItem>

          <GroupedListItem className="flex flex-wrap items-center justify-between gap-3 py-3">
            <Button
              render={<Link href={PAGE_ROUTES.ADMIN_SYSTEM} />}
              nativeButton={false}
              variant="outline"
              size="sm"
            >
              Pemantauan Sistem &amp; Keepalive
            </Button>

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
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>
    </div>
  );
}
