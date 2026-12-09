'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import { AlertTriangleIcon } from 'lucide-react';
import { ARCHIVE_BRAND_LOGOS, ARCHIVE_LIMITS } from '@/shared/config';
import type { StorageProviderId } from '@/shared/api';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Progress } from '@/shared/ui/progress';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '../model/types';

export type QuotaDetailKind = 'r2' | 'supabase' | 'database';

interface QuotaMetricItem {
  label: string;
  value: string;
}

interface QuotaDetailSpec {
  title: string;
  description: string;
  metrics: QuotaMetricItem[];
  emptyNote?: string;
  tables?: { tableName: string; totalBytes: number }[];
}

interface SupabaseQuotaKpiGridProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  activeProvider?: StorageProviderId;
  storageAction?: ReactNode;
  databaseAction?: ReactNode;
  showTableBreakdown?: boolean;
  onInspectDetail?: (kind: QuotaDetailKind) => void;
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
      <span className="text-xs font-medium tabular-nums text-foreground">{value}</span>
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
  onInspectDetail,
}: SupabaseQuotaKpiGridProps) {
  const [detailKind, setDetailKind] = useState<QuotaDetailKind | null>(null);
  const handleInspect = (kind: QuotaDetailKind) => {
    if (onInspectDetail) {
      onInspectDetail(kind);
      return;
    }
    setDetailKind(kind);
  };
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

  const detailSpecs: Record<QuotaDetailKind, QuotaDetailSpec> = {
    r2: {
      title: 'Detail Cloudflare R2 Storage',
      description: `${formatBytes(r2Stats.totalBytes)} dari batas gratis ${formatBytes(ARCHIVE_LIMITS.R2_FREE_STORAGE_QUOTA_BYTES)} (${r2Pct}% terpakai).`,
      metrics: [
        {
          label: 'Rekaman Audio',
          value: `${r2Stats.audioFileCount} file (${formatBytes(r2Stats.audioBytes)})`,
        },
        {
          label: 'Foto Selfie',
          value: `${r2Stats.selfieFileCount} file (${formatBytes(r2Stats.selfieBytes)})`,
        },
      ],
    },
    supabase: {
      title: 'Detail Supabase Storage',
      description: `${formatBytes(supabaseStats.totalBytes)} dari batas gratis ${formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)} (${storagePct}% terpakai).`,
      metrics: [
        {
          label: 'Tersimpan di Bucket',
          value: `${supabaseStats.audioFileCount + supabaseStats.selfieFileCount} file`,
        },
        {
          label: 'Belum Diarsipkan',
          value: `${pendingArchiveCount} file`,
        },
        {
          label: 'Rekaman Audio',
          value: `${supabaseStats.audioFileCount} file (${formatBytes(supabaseStats.audioBytes)})`,
        },
        {
          label: 'Foto Selfie',
          value: `${supabaseStats.selfieFileCount} file (${formatBytes(supabaseStats.selfieBytes)})`,
        },
      ],
      emptyNote:
        stats.storedFileCount === 0 && supabaseStats.selfieFileCount === 0
          ? 'Bucket bersih. Belum ada file tersimpan.'
          : undefined,
    },
    database: {
      title: 'Detail Database PostgreSQL',
      description: `${formatBytes(dbStats.databaseBytes)} dari batas gratis ${formatBytes(dbStats.quotaBytes)} (${dbPct}% terpakai).`,
      metrics: [
        {
          label: 'Data Aplikasi (public)',
          value: formatBytes(dbStats.publicSchemaBytes),
        },
        {
          label: 'Sistem Database',
          value: formatBytes(dbStats.systemOverheadBytes),
        },
        {
          label: 'Siap Di-purge',
          value: `${dbStats.purgeableBackedUpSessionsCount} sesi (${dbStats.purgeableBackedUpAnswersCount} jwb)`,
        },
        {
          label: 'Sesi Aktif Dilindungi',
          value: `${dbStats.activeLiveSessionsCount} sesi`,
        },
      ],
      tables: showTableBreakdown ? dbStats.tableSizes : [],
    },
  };

  const activeDetail = detailKind ? detailSpecs[detailKind] : null;

  return (
    <>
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
              <span className="text-xs tabular-nums text-muted-foreground">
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
                    : `Penggunaan Cloudflare R2 mencapai ${r2Pct}% dari batas gratis ${formatBytes(ARCHIVE_LIMITS.R2_FREE_STORAGE_QUOTA_BYTES)}.`}
                </AlertDescription>
              </Alert>
            ) : null}
          </CardContent>

          <CardFooter className="mt-auto justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 sm:min-h-8"
              aria-label="Lihat detail kapasitas Cloudflare R2 Storage"
              onClick={() => handleInspect('r2')}
            >
              Lihat detail
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start gap-3">
            <BrandMark src={ARCHIVE_BRAND_LOGOS.supabase} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <CardTitle>Kapasitas Supabase Storage</CardTitle>
                {activeProvider ? (
                  <Badge
                    variant={activeProvider === 'supabase' ? 'default' : 'secondary'}
                    className="text-[11px]"
                  >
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
              <span className="text-xs tabular-nums text-muted-foreground">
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
          </CardContent>

          <CardFooter className="mt-auto flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 sm:min-h-8"
              aria-label="Lihat detail kapasitas Supabase Storage"
              onClick={() => handleInspect('supabase')}
            >
              Lihat detail
            </Button>
            {storageAction}
          </CardFooter>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start gap-3">
            <BrandMark src={ARCHIVE_BRAND_LOGOS.supabase} />
            <div className="min-w-0 flex-1 space-y-1">
              <CardTitle>Kapasitas Database PostgreSQL</CardTitle>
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
              <span className="text-xs tabular-nums text-muted-foreground">{dbPct}% terpakai</span>
            </div>

            <Progress value={dbPct} aria-label={`Penggunaan Database PostgreSQL ${dbPct}%`} />

            {dbAlert ? (
              <Alert variant={dbAlert === 'critical' ? 'destructive' : 'default'}>
                <AlertTriangleIcon aria-hidden="true" />
                <AlertDescription className="text-xs">
                  {dbAlert === 'critical'
                    ? `Database PostgreSQL hampir penuh (${dbPct}%). Segera purge sesi ter-backup.`
                    : `Database PostgreSQL mencapai ${dbPct}% dari batas gratis.`}
                </AlertDescription>
              </Alert>
            ) : null}
          </CardContent>

          <CardFooter className="mt-auto flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 sm:min-h-8"
              aria-label="Lihat detail kapasitas Database PostgreSQL"
              onClick={() => handleInspect('database')}
            >
              Lihat detail
            </Button>
            {databaseAction}
          </CardFooter>
        </Card>
      </div>

      <Dialog
        open={activeDetail !== null}
        onOpenChange={(open) => {
          if (!open) setDetailKind(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{activeDetail?.title}</DialogTitle>
            <DialogDescription>{activeDetail?.description}</DialogDescription>
          </DialogHeader>

          {activeDetail ? (
            <div className="space-y-4">
              {activeDetail.emptyNote ? (
                <p className="text-xs text-muted-foreground">{activeDetail.emptyNote}</p>
              ) : null}

              <div className="grid grid-cols-2 gap-2">
                {activeDetail.metrics.map((metric) => (
                  <AtomicSubMetric key={metric.label} label={metric.label} value={metric.value} />
                ))}
              </div>

              {activeDetail.tables && activeDetail.tables.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Ukuran Tabel</p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {activeDetail.tables.slice(0, 6).map((tbl) => (
                      <div
                        key={tbl.tableName}
                        className="flex items-center justify-between rounded-md bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground"
                      >
                        <span className="truncate">{tbl.tableName}</span>
                        <span className="shrink-0 text-foreground">
                          {formatBytes(tbl.totalBytes)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <DialogFooter flush>
            <Button type="button" variant="outline" onClick={() => setDetailKind(null)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
