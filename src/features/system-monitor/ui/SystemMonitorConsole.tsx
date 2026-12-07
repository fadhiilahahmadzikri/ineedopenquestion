'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ActivityIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  DatabaseIcon,
  ExternalLinkIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  XCircleIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAdminLivePresence } from '@/entities/session';
import { ApiHttpError } from '@/shared/api';
import { ARCHIVE_LIMITS, PAGE_ROUTES } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Progress } from '@/shared/ui/progress';
import { Spinner } from '@/shared/ui/spinner';
import {
  fetchSystemMonitorOverviewClient,
  pingKeepaliveNowClient,
} from '../api/system-monitor.client';
import type { SystemMonitorOverview } from '../model/types';

export function SystemMonitorConsole({
  initialOverview,
}: {
  initialOverview: SystemMonitorOverview;
}) {
  const { subscribeDbChanges } = useAdminLivePresence();
  const [overview, setOverview] = useState<SystemMonitorOverview>(initialOverview);
  const [pinging, setPinging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const refreshOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await fetchSystemMonitorOverviewClient();
      setOverview(next);
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang status sistem.',
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(
    () => subscribeDbChanges(() => void refreshOverview()),
    [refreshOverview, subscribeDbChanges],
  );

  async function handlePingNow() {
    setPinging(true);
    try {
      const updated = await pingKeepaliveNowClient();
      setOverview((prev) => ({ ...prev, keepalive: updated }));
      toast.success('Keepalive ping berhasil dicatat di Supabase.');
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal menjalankan ping keepalive.',
      );
    } finally {
      setPinging(false);
    }
  }

  const storagePct = Math.min(
    100,
    Math.round(
      (overview.storage.storedTotalBytes / ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES) * 1000,
    ) / 10,
  );
  const dbPct = Math.min(
    100,
    Math.round((overview.database.databaseBytes / overview.database.quotaBytes) * 1000) / 10,
  );
  const latestBackup = overview.backupRuns[0] ?? null;
  const latestBackupStale = latestBackup?.stale ?? false;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Pemantauan Sistem</h1>
          <p className="text-sm text-muted-foreground">
            Status keepalive Supabase, kapasitas database &amp; storage, serta laporan full DB
            backup otomatis.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={() => void refreshOverview()}
        >
          {refreshing ? (
            <Spinner className="size-3.5" />
          ) : (
            <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
          )}
          Muat Ulang
        </Button>
      </div>

      <GroupedSection
        title="Supabase Keepalive"
        description={`Mencegah project gratis Supabase pause otomatis akibat tidak ada aktivitas. Ambang batas: ${ARCHIVE_LIMITS.KEEPALIVE_STALE_HOURS} jam.`}
        action={
          overview.keepalive ? (
            <Badge variant={overview.keepalive.stale ? 'destructive' : 'secondary'}>
              {overview.keepalive.stale
                ? `Terlambat (${overview.keepalive.ageHours} jam)`
                : 'Aktif'}
            </Badge>
          ) : (
            <Badge variant="outline">Belum Terinisialisasi</Badge>
          )
        }
      >
        <GroupedList>
          <GroupedListItem className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ActivityIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="space-y-0.5 text-sm">
                {overview.keepalive ? (
                  <>
                    <p className="font-medium text-foreground">
                      Ping terakhir: {new Date(overview.keepalive.lastPingAt).toLocaleString('id-ID')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Total heartbeat tercatat:{' '}
                      <span className="font-mono font-medium text-foreground">
                        {overview.keepalive.pingCount}x
                      </span>{' '}
                      · Usia {overview.keepalive.ageHours} jam lalu
                    </p>
                  </>
                ) : (
                  <p className="text-muted-foreground">
                    Tabel <code>public.keepalive</code> belum memiliki baris aktif. Klik Ping
                    Sekarang untuk memicu RPC keepalive.
                  </p>
                )}
              </div>
            </div>

            <Button type="button" size="sm" disabled={pinging} onClick={() => void handlePingNow()}>
              {pinging ? <Spinner data-icon="inline-start" /> : null}
              Ping Sekarang
            </Button>
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Ringkasan Kuota Supabase"
        description="Pemakaian langsung bucket Storage (1 GB) dan PostgreSQL Database (500 MB)."
        action={
          <Button
            render={<Link href={PAGE_ROUTES.ADMIN_ARCHIVE} />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            Kelola Arsip &amp; Purge
          </Button>
        }
      >
        <GroupedList>
          <GroupedListItem className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">Supabase Storage (interview-audio)</span>
              <span className="font-mono text-muted-foreground">
                {formatBytes(overview.storage.storedTotalBytes)} /{' '}
                {formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)} ({storagePct}%)
              </span>
            </div>
            <Progress value={storagePct} aria-label={`Supabase Storage ${storagePct}%`} />
          </GroupedListItem>

          <GroupedListItem className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <DatabaseIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                Supabase Postgres Database
              </span>
              <span className="font-mono text-muted-foreground">
                {formatBytes(overview.database.databaseBytes)} /{' '}
                {formatBytes(overview.database.quotaBytes)} ({dbPct}%)
              </span>
            </div>
            <Progress value={dbPct} aria-label={`Supabase Postgres ${dbPct}%`} />

            <p className="text-xs text-muted-foreground">
              Data aplikasi (<code>public</code>):{' '}
              <strong className="font-medium text-foreground">
                {formatBytes(overview.database.publicSchemaBytes)}
              </strong>{' '}
              · Sistem PostgreSQL/Supabase:{' '}
              <strong className="font-medium text-foreground">
                {formatBytes(overview.database.systemOverheadBytes)}
              </strong>{' '}
              (tidak berkurang saat purge)
            </p>

            {overview.database.tableSizes.length > 0 ? (
              <div className="grid gap-1.5 pt-1 text-xs text-muted-foreground sm:grid-cols-2">
                {overview.database.tableSizes.map((tbl) => (
                  <div
                    key={tbl.tableName}
                    className="flex items-center justify-between rounded-md bg-muted/40 px-2.5 py-1.5 font-mono"
                  >
                    <span className="truncate">{tbl.tableName}</span>
                    <span>
                      {formatBytes(tbl.totalBytes)} ({tbl.rowEstimate} baris)
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Riwayat Full DB Backup (GitHub Actions)"
        description="Snapshot pg_dump terenkripsi age yang diunggah ke Google Drive oleh workflow terjadwal."
      >
        {latestBackupStale ? (
          <Alert variant="destructive" className="mb-3">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription className="text-xs">
              Backup full DB terakhir sudah melewati {ARCHIVE_LIMITS.KEEPALIVE_STALE_HOURS} jam.
              Periksa workflow GitHub Actions Anda.
            </AlertDescription>
          </Alert>
        ) : null}

        <GroupedList>
          {overview.backupRuns.length === 0 ? (
            <GroupedListItem className="space-y-1 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                Belum ada laporan backup GitHub Actions masuk ke <code>/api/backup/report</code>.
              </p>
              <p className="text-xs">
                Aktifkan secrets <code>BACKUP_REPORT_SECRET</code>, <code>SUPABASE_DB_URL</code>,{' '}
                <code>AGE_RECIPIENT</code>, dan <code>RCLONE_CONF</code> di GitHub Environment
                untuk mengotomatiskan snapshot harian.
              </p>
            </GroupedListItem>
          ) : (
            overview.backupRuns.map((run) => (
              <GroupedListItem
                key={run.id}
                className="flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {run.status === 'success' ? (
                      <CheckCircle2Icon className="size-4 text-primary" aria-hidden="true" />
                    ) : (
                      <XCircleIcon className="size-4 text-destructive" aria-hidden="true" />
                    )}
                    <span className="text-sm font-medium text-foreground">
                      {run.fileName ?? `Run #${run.runId}`}
                    </span>
                    <Badge variant={run.status === 'success' ? 'secondary' : 'destructive'}>
                      {run.status === 'success' ? 'Berhasil' : `Gagal (${run.stage})`}
                    </Badge>
                    {run.drillPassed !== null ? (
                      <Badge variant={run.drillPassed ? 'outline' : 'destructive'}>
                        <ShieldCheckIcon className="mr-1 size-3" aria-hidden="true" />
                        {run.drillPassed ? 'Restore Drill OK' : 'Drill Gagal'}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">
                    {new Date(run.finishedAt).toLocaleString('id-ID')} · {run.durationSeconds}d
                    {run.dbSizeBytes ? ` · DB ${formatBytes(run.dbSizeBytes)}` : ''}
                    {run.encryptedBytes ? ` · File ${formatBytes(run.encryptedBytes)}` : ''}
                  </p>
                  {run.errorMessage ? (
                    <p className="text-xs text-destructive">{run.errorMessage}</p>
                  ) : null}
                  {run.warnings ? (
                    <p className="text-xs text-muted-foreground">Catatan: {run.warnings}</p>
                  ) : null}
                </div>

                {run.runUrl ? (
                  <Button
                    render={
                      <a href={run.runUrl} target="_blank" rel="noreferrer noopener" />
                    }
                    nativeButton={false}
                    variant="ghost"
                    size="sm"
                  >
                    Log GitHub
                    <ExternalLinkIcon data-icon="inline-end" aria-hidden="true" />
                  </Button>
                ) : null}
              </GroupedListItem>
            ))
          )}
        </GroupedList>
      </GroupedSection>
    </div>
  );
}
