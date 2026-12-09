'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { AlertTriangleIcon } from 'lucide-react';
import { ARCHIVE_BRAND_LOGOS, ARCHIVE_LIMITS } from '@/shared/config';
import type { StorageProviderId } from '@/shared/api';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '../model/types';

interface SupabaseQuotaKpiGridProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  activeProvider?: StorageProviderId;
  storageAction?: ReactNode;
  databaseAction?: ReactNode;
  showTableBreakdown?: boolean;
}

function getQuotaAlertLevel(pct: number): 'critical' | 'warn' | null {
  if (pct >= ARCHIVE_LIMITS.QUOTA_CRITICAL_PCT) return 'critical';
  if (pct >= ARCHIVE_LIMITS.QUOTA_WARN_PCT) return 'warn';
  return null;
}

function BrandMark({ src }: { src: string }) {
  return (
    <SkeuomorphicShelter size="md">
      <Image
        src={src}
        alt=""
        width={18}
        height={18}
        unoptimized
        aria-hidden="true"
        className="size-4.5"
      />
    </SkeuomorphicShelter>
  );
}

function AtomicSubMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border/50 bg-muted/25 px-2.5 py-2">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="font-mono text-xs font-medium text-foreground">{value}</span>
    </div>
  );
}

export function SupabaseQuotaKpiGrid({
  stats,
  dbStats,
  activeProvider,
  storageAction,
  databaseAction,
  showTableBreakdown = true,
}: SupabaseQuotaKpiGridProps) {
  const r2Stats = stats.byProvider.r2;
  const supabaseStats = stats.byProvider.supabase;

  const r2Pct = Math.min(
    100,
    Math.round((r2Stats.totalBytes / ARCHIVE_LIMITS.R2_FREE_STORAGE_QUOTA_BYTES) * 1000) / 10,
  );
  const storagePct = Math.min(
    100,
    Math.round((supabaseStats.totalBytes / ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES) * 1000) / 10,
  );
  const dbPct = Math.min(
    100,
    Math.round((dbStats.databaseBytes / dbStats.quotaBytes) * 1000) / 10,
  );
  const r2Alert = getQuotaAlertLevel(r2Pct);
  const storageAlert = getQuotaAlertLevel(storagePct);
  const dbAlert = getQuotaAlertLevel(dbPct);
  const pendingArchiveCount = stats.unarchivedCompletedCount + stats.unarchivedAbandonedCount;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-start gap-3">
          <BrandMark src={ARCHIVE_BRAND_LOGOS.cloudflare_r2} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <CardTitle>Kapasitas Cloudflare R2 Storage</CardTitle>
              {activeProvider === 'r2' ? (
                <Badge className="text-[11px]">Aktif</Badge>
              ) : null}
            </div>
            <CardDescription>
              Bucket R2 Audio &amp; Selfie · Batas gratis{' '}
              {formatBytes(ARCHIVE_LIMITS.R2_FREE_STORAGE_QUOTA_BYTES)}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col gap-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatBytes(r2Stats.totalBytes)}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {r2Pct}% terpakai
            </span>
          </div>

          <Progress value={r2Pct} aria-label={`Penggunaan Cloudflare R2 ${r2Pct}%`} />

          {r2Alert ? (
            <Alert variant={r2Alert === 'critical' ? 'destructive' : 'default'}>
              <AlertTriangleIcon aria-hidden="true" />
              <AlertDescription className="text-xs">
                {r2Alert === 'critical'
                  ? `Cloudflare R2 hampir memenuhi kuota gratis (${r2Pct}%).`
                  : `Penggunaan Cloudflare R2 mencapai ${r2Pct}% dari batas gratis 10 GB.`}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <AtomicSubMetric
              label="Rekaman Audio"
              value={`${r2Stats.audioFileCount} file (${formatBytes(r2Stats.audioBytes)})`}
            />
            <AtomicSubMetric
              label="Foto Selfie"
              value={`${r2Stats.selfieFileCount} file (${formatBytes(r2Stats.selfieBytes)})`}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start gap-3">
          <BrandMark src={ARCHIVE_BRAND_LOGOS.supabase} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <CardTitle>Kapasitas Supabase Storage</CardTitle>
              {activeProvider ? (
                <Badge variant={activeProvider === 'supabase' ? 'default' : 'secondary'} className="text-[11px]">
                  {activeProvider === 'supabase' ? 'Aktif' : 'Legacy'}
                </Badge>
              ) : null}
            </div>
            <CardDescription>
              Bucket <code>interview-audio</code> · Batas gratis{' '}
              {formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col gap-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatBytes(supabaseStats.totalBytes)}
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

          {stats.storedFileCount === 0 && supabaseStats.selfieFileCount === 0 ? (
            <p className="text-xs text-muted-foreground">
              Bucket bersih. Belum ada file tersimpan.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <AtomicSubMetric
                label="Tersimpan di Bucket"
                value={`${supabaseStats.audioFileCount + supabaseStats.selfieFileCount} file`}
              />
              <AtomicSubMetric
                label="Belum Diarsipkan"
                value={`${pendingArchiveCount} file`}
              />
            </div>
          )}
        </CardContent>

        {storageAction ? (
          <CardFooter className="mt-auto justify-end gap-2">{storageAction}</CardFooter>
        ) : null}
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start gap-3">
          <BrandMark src={ARCHIVE_BRAND_LOGOS.supabase} />
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle>Kapasitas Supabase Postgres Database</CardTitle>
            <CardDescription>
              Batas gratis {formatBytes(dbStats.quotaBytes)} (PostgreSQL)
            </CardDescription>
          </div>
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

          <div className="grid grid-cols-2 gap-2">
            <AtomicSubMetric
              label="Data Aplikasi (public)"
              value={formatBytes(dbStats.publicSchemaBytes)}
            />
            <AtomicSubMetric
              label="Sistem Supabase"
              value={formatBytes(dbStats.systemOverheadBytes)}
            />
            <AtomicSubMetric
              label="Siap Di-purge"
              value={`${dbStats.purgeableBackedUpSessionsCount} sesi (${dbStats.purgeableBackedUpAnswersCount} jwb)`}
            />
            <AtomicSubMetric
              label="Sesi Aktif Dilindungi"
              value={`${dbStats.activeLiveSessionsCount} sesi`}
            />
          </div>

          {showTableBreakdown && dbStats.tableSizes.length > 0 ? (
            <div className="grid gap-1.5 sm:grid-cols-2">
              {dbStats.tableSizes.slice(0, 4).map((tbl) => (
                <div
                  key={tbl.tableName}
                  className="flex items-center justify-between rounded-md bg-muted/40 px-2 py-1 font-mono text-[11px] text-muted-foreground"
                >
                  <span className="truncate">{tbl.tableName}</span>
                  <span className="text-foreground">{formatBytes(tbl.totalBytes)}</span>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>

        {databaseAction ? (
          <CardFooter className="mt-auto justify-end gap-2">{databaseAction}</CardFooter>
        ) : null}
      </Card>
    </div>
  );
}
