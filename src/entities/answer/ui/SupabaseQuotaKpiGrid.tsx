'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { AlertTriangleIcon } from 'lucide-react';
import { ARCHIVE_BRAND_LOGOS, ARCHIVE_LIMITS } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '../model/types';

interface SupabaseQuotaKpiGridProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  storageAction?: ReactNode;
  databaseAction?: ReactNode;
  showTableBreakdown?: boolean;
}

function getQuotaAlertLevel(pct: number): 'critical' | 'warn' | null {
  if (pct >= ARCHIVE_LIMITS.QUOTA_CRITICAL_PCT) return 'critical';
  if (pct >= ARCHIVE_LIMITS.QUOTA_WARN_PCT) return 'warn';
  return null;
}

function SupabaseBrandMark() {
  return (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted/50 ring-1 ring-border/50">
      <Image
        src={ARCHIVE_BRAND_LOGOS.supabase}
        alt=""
        width={18}
        height={18}
        unoptimized
        aria-hidden="true"
        className="size-4.5"
      />
    </div>
  );
}

export function SupabaseQuotaKpiGrid({
  stats,
  dbStats,
  storageAction,
  databaseAction,
  showTableBreakdown = true,
}: SupabaseQuotaKpiGridProps) {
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

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Kapasitas Supabase Storage</CardTitle>
          <CardDescription>
            Bucket <code>interview-audio</code> · Batas gratis{' '}
            {formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)}
          </CardDescription>
          <CardAction>
            <SupabaseBrandMark />
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col gap-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatBytes(stats.storedTotalBytes)}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {storagePct}% terpakai
            </span>
          </div>

          <Progress value={storagePct} aria-label={`Penggunaan Supabase Storage ${storagePct}%`} />

          {storageAlert ? (
            <Alert variant={storageAlert === 'critical' ? 'destructive' : 'default'}>
              <AlertTriangleIcon aria-hidden="true" />
              <AlertDescription className="text-xs">
                {storageAlert === 'critical'
                  ? `Supabase Storage hampir penuh (${storagePct}%). Segera backup dan bersihkan file terarsip.`
                  : `Penggunaan Supabase Storage mencapai ${storagePct}%. Pertimbangkan untuk backup dan mengosongkan file lama.`}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-1 text-xs text-muted-foreground">
            {stats.storedFileCount === 0 ? (
              <p>Bucket bersih. Belum ada file rekaman suara tersimpan.</p>
            ) : (
              <>
                <p>
                  Tersimpan:{' '}
                  <strong className="font-medium text-foreground">
                    {stats.storedFileCount} file ({formatBytes(stats.storedTotalBytes)})
                  </strong>
                </p>
                <p>
                  Belum diarsip:{' '}
                  <strong className="font-medium text-foreground">
                    {stats.unarchivedCompletedCount + stats.unarchivedAbandonedCount} file
                  </strong>
                  {stats.unarchivedInProgressCount > 0
                    ? ` · ${stats.unarchivedInProgressCount} sesi berjalan`
                    : ''}
                </p>
              </>
            )}
          </div>
        </CardContent>

        {storageAction ? (
          <CardFooter className="mt-auto justify-end gap-2">{storageAction}</CardFooter>
        ) : null}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kapasitas Supabase Postgres Database</CardTitle>
          <CardDescription>
            Batas gratis {formatBytes(dbStats.quotaBytes)} (PostgreSQL)
          </CardDescription>
          <CardAction>
            <SupabaseBrandMark />
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col gap-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatBytes(dbStats.databaseBytes)}
            </span>
            <span className="font-mono text-xs text-muted-foreground">{dbPct}% terpakai</span>
          </div>

          <Progress value={dbPct} aria-label={`Penggunaan Supabase Postgres ${dbPct}%`} />

          {dbAlert ? (
            <Alert variant={dbAlert === 'critical' ? 'destructive' : 'default'}>
              <AlertTriangleIcon aria-hidden="true" />
              <AlertDescription className="text-xs">
                {dbAlert === 'critical'
                  ? `Supabase Postgres Database hampir penuh (${dbPct}%). Segera purge sesi ter-backup.`
                  : `Supabase Postgres Database mencapai ${dbPct}% dari batas gratis.`}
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
              </strong>
            </p>
            <p>
              Siap di-purge:{' '}
              <strong className="font-medium text-foreground">
                {dbStats.purgeableBackedUpSessionsCount} sesi (
                {dbStats.purgeableBackedUpAnswersCount} jawaban)
              </strong>
              {dbStats.activeLiveSessionsCount > 0
                ? ` · ${dbStats.activeLiveSessionsCount} sesi aktif dilindungi`
                : ''}
            </p>

            {showTableBreakdown && dbStats.tableSizes.length > 0 ? (
              <div className="grid gap-1.5 pt-1 sm:grid-cols-2">
                {dbStats.tableSizes.slice(0, 4).map((tbl) => (
                  <div
                    key={tbl.tableName}
                    className="flex items-center justify-between rounded-md bg-muted/40 px-2 py-1 font-mono text-[11px]"
                  >
                    <span className="truncate">{tbl.tableName}</span>
                    <span>{formatBytes(tbl.totalBytes)}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </CardContent>

        {databaseAction ? (
          <CardFooter className="mt-auto justify-end gap-2">{databaseAction}</CardFooter>
        ) : null}
      </Card>
    </div>
  );
}
