'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  AlertTriangleIcon,
  EyeIcon,
  MoreVerticalIcon,
  Trash2Icon,
} from 'lucide-react';
import type { StorageProviderId } from '@/shared/api';
import { ARCHIVE_BRAND_LOGOS, ARCHIVE_LIMITS } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Progress } from '@/shared/ui/progress';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '../model/types';

export type QuotaDetailKind = 'r2' | 'supabase' | 'database';

export interface QuotaPurgeMenuAction {
  count: number;
  pending?: boolean;
  onTrigger: () => void;
}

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
  storagePurge?: QuotaPurgeMenuAction;
  databasePurge?: QuotaPurgeMenuAction;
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
    <SkeuomorphicShelter size="sm">
      <Image
        src={src}
        alt=""
        width={16}
        height={16}
        unoptimized
        aria-hidden="true"
        className="size-4"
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

interface QuotaTrayCardProps {
  title: string;
  subtitle: string;
  brandSrc: string;
  badge?: { label: string; variant: 'default' | 'secondary' } | null;
  usedText: string;
  pct: number;
  progressLabel: string;
  alert: 'critical' | 'warn' | null;
  alertText?: string;
  menuLabel: string;
  onInspect: () => void;
  purgeAction?: {
    label: string;
    disabled?: boolean;
    pending?: boolean;
    onTrigger: () => void;
  } | null;
}

function QuotaTrayCard({
  title,
  subtitle,
  brandSrc,
  badge,
  usedText,
  pct,
  progressLabel,
  alert,
  alertText,
  menuLabel,
  onInspect,
  purgeAction,
}: QuotaTrayCardProps) {
  return (
    <div className="flex h-full flex-col rounded-2xl bg-surface-tray p-1.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
      <div className="flex flex-1 flex-col justify-between gap-3 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] sm:p-4">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <BrandMark src={brandSrc} />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>
                {badge ? (
                  <Badge variant={badge.variant} className="text-[11px]">
                    {badge.label}
                  </Badge>
                ) : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="-mt-0.5 -mr-1 shrink-0 max-md:size-10"
                  aria-label={menuLabel}
                />
              }
            >
              {purgeAction?.pending ? (
                <Spinner className="size-4" aria-hidden="true" />
              ) : (
                <MoreVerticalIcon className="size-4" aria-hidden="true" />
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={onInspect}>
                <EyeIcon aria-hidden="true" />
                Lihat detail
              </DropdownMenuItem>
              {purgeAction ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={purgeAction.disabled || purgeAction.pending}
                    onClick={purgeAction.onTrigger}
                  >
                    {purgeAction.pending ? (
                      <Spinner className="size-4" aria-hidden="true" />
                    ) : (
                      <Trash2Icon aria-hidden="true" />
                    )}
                    {purgeAction.label}
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <button
          type="button"
          aria-label={`Lihat detail kapasitas ${title}`}
          onClick={onInspect}
          className="group/metric flex w-full cursor-pointer flex-col gap-2 rounded-lg p-1 text-left transition-colors hover:bg-surface-row-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {usedText}
            </span>
            <span className="text-xs tabular-nums text-muted-foreground">{pct}% terpakai</span>
          </div>
          <Progress value={pct} aria-label={progressLabel} />
        </button>

        {alert && alertText ? (
          <Alert variant={alert === 'critical' ? 'destructive' : 'default'} className="py-2">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription className="text-xs">{alertText}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    </div>
  );
}

export function SupabaseQuotaKpiGrid({
  stats,
  dbStats,
  activeProvider,
  storagePurge,
  databasePurge,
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
      <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-3">
        <QuotaTrayCard
          title="Cloudflare R2 Storage"
          subtitle={`Batas gratis ${formatBytes(ARCHIVE_LIMITS.R2_FREE_STORAGE_QUOTA_BYTES)}`}
          brandSrc={ARCHIVE_BRAND_LOGOS.cloudflare_r2}
          badge={activeProvider === 'r2' ? { label: 'Aktif', variant: 'default' } : null}
          usedText={formatBytes(r2Stats.totalBytes)}
          pct={r2Pct}
          progressLabel={`Penggunaan Cloudflare R2 ${r2Pct}%`}
          alert={r2Alert}
          alertText={
            r2Alert === 'critical'
              ? `Cloudflare R2 hampir penuh (${r2Pct}%).`
              : r2Alert
                ? `Pemakaian mencapai ${r2Pct}% kuota gratis.`
                : undefined
          }
          menuLabel="Menu kapasitas Cloudflare R2 Storage"
          onInspect={() => handleInspect('r2')}
        />

        <QuotaTrayCard
          title="Supabase Storage"
          subtitle={`Batas gratis ${formatBytes(ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES)}`}
          brandSrc={ARCHIVE_BRAND_LOGOS.supabase}
          badge={
            activeProvider
              ? {
                  label: activeProvider === 'supabase' ? 'Aktif' : 'Legacy',
                  variant: activeProvider === 'supabase' ? 'default' : 'secondary',
                }
              : null
          }
          usedText={formatBytes(supabaseStats.totalBytes)}
          pct={storagePct}
          progressLabel={`Penggunaan Supabase Storage ${storagePct}%`}
          alert={storageAlert}
          alertText={
            storageAlert === 'critical'
              ? `Supabase Storage hampir penuh (${storagePct}%). Segera bersihkan file terarsip.`
              : storageAlert
                ? `Pemakaian mencapai ${storagePct}%. Backup dan bersihkan file lama.`
                : undefined
          }
          menuLabel="Menu kapasitas Supabase Storage"
          onInspect={() => handleInspect('supabase')}
          purgeAction={
            storagePurge && storagePurge.count > 0
              ? {
                  label: `Bersihkan ${storagePurge.count} File Terarsip`,
                  pending: storagePurge.pending,
                  onTrigger: storagePurge.onTrigger,
                }
              : null
          }
        />

        <QuotaTrayCard
          title="Database PostgreSQL"
          subtitle={`Batas gratis ${formatBytes(dbStats.quotaBytes)}`}
          brandSrc={ARCHIVE_BRAND_LOGOS.supabase}
          usedText={formatBytes(dbStats.databaseBytes)}
          pct={dbPct}
          progressLabel={`Penggunaan Database PostgreSQL ${dbPct}%`}
          alert={dbAlert}
          alertText={
            dbAlert === 'critical'
              ? `Database PostgreSQL hampir penuh (${dbPct}%). Segera purge sesi ter-backup.`
              : dbAlert
                ? `Pemakaian mencapai ${dbPct}% dari batas gratis.`
                : undefined
          }
          menuLabel="Menu kapasitas Database PostgreSQL"
          onInspect={() => handleInspect('database')}
          purgeAction={
            databasePurge
              ? {
                  label: `Purge Sesi Ter-backup (${databasePurge.count})`,
                  disabled: databasePurge.count === 0,
                  onTrigger: databasePurge.onTrigger,
                }
              : null
          }
        />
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

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailKind(null)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
