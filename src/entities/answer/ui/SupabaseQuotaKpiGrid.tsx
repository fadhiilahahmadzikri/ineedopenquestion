'use client';

import { useState } from 'react';
import type { StorageProviderId } from '@/shared/api';
import { ARCHIVE_BRAND_LOGOS, ARCHIVE_LIMITS } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import type {
  AudioStorageStats,
  StorageProviderQuotaSummary,
  SupabaseDatabaseQuotaStats,
} from '../model/types';
import {
  AtomicSubMetric,
  QuotaTrayCard,
  type SubMetricPurgeAction,
} from './QuotaTrayCard';

export type QuotaDetailKind = 'r2' | 'supabase' | 'database';
export type QuotaMediaCategory = 'audio' | 'selfie';

export interface QuotaPurgeMenuAction {
  count: number;
  pending?: boolean;
  onTrigger: () => void;
}

export interface QuotaMediaCategoryPurgeTarget {
  provider: StorageProviderId;
  mediaCategory: QuotaMediaCategory;
  fileCount: number;
  bytes: number;
}

interface QuotaMetricItem {
  label: string;
  value: string;
  purge?: SubMetricPurgeAction;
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
  onPurgeMediaCategory?: (target: QuotaMediaCategoryPurgeTarget) => void;
  purgingMediaKey?: string | null;
}

function getQuotaAlertLevel(pct: number): 'critical' | 'warn' | null {
  if (pct >= ARCHIVE_LIMITS.QUOTA_CRITICAL_PCT) return 'critical';
  if (pct >= ARCHIVE_LIMITS.QUOTA_WARN_PCT) return 'warn';
  return null;
}

export function SupabaseQuotaKpiGrid({
  stats,
  dbStats,
  activeProvider,
  storagePurge,
  databasePurge,
  showTableBreakdown = true,
  onInspectDetail,
  onPurgeMediaCategory,
  purgingMediaKey = null,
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

  const buildMediaCategoryMetrics = (
    provider: StorageProviderId,
    providerLabel: string,
    providerStats: StorageProviderQuotaSummary,
  ): QuotaMetricItem[] => [
    {
      label: 'Rekaman Audio',
      value: `${providerStats.audioFileCount} file (${formatBytes(providerStats.audioBytes)})`,
      purge: onPurgeMediaCategory
        ? {
            ariaLabel: `Purge Rekaman Audio ${providerLabel}`,
            tooltip:
              providerStats.audioFileCount > 0
                ? `Purge semua rekaman audio di ${providerLabel}`
                : 'Tidak ada rekaman audio untuk di-purge',
            disabled: providerStats.audioFileCount === 0,
            pending: purgingMediaKey === `${provider}:audio`,
            onTrigger: () =>
              onPurgeMediaCategory({
                provider,
                mediaCategory: 'audio',
                fileCount: providerStats.audioFileCount,
                bytes: providerStats.audioBytes,
              }),
          }
        : undefined,
    },
    {
      label: 'Foto Selfie',
      value: `${providerStats.selfieFileCount} file (${formatBytes(providerStats.selfieBytes)})`,
      purge: onPurgeMediaCategory
        ? {
            ariaLabel: `Purge Foto Selfie ${providerLabel}`,
            tooltip:
              providerStats.selfieFileCount > 0
                ? `Purge semua foto selfie di ${providerLabel}`
                : 'Tidak ada foto selfie untuk di-purge',
            disabled: providerStats.selfieFileCount === 0,
            pending: purgingMediaKey === `${provider}:selfie`,
            onTrigger: () =>
              onPurgeMediaCategory({
                provider,
                mediaCategory: 'selfie',
                fileCount: providerStats.selfieFileCount,
                bytes: providerStats.selfieBytes,
              }),
          }
        : undefined,
    },
  ];

  const detailSpecs: Record<QuotaDetailKind, QuotaDetailSpec> = {
    r2: {
      title: 'Detail Cloudflare R2 Storage',
      description: `${formatBytes(r2Stats.totalBytes)} dari batas gratis ${formatBytes(ARCHIVE_LIMITS.R2_FREE_STORAGE_QUOTA_BYTES)} (${r2Pct}% terpakai).`,
      metrics: buildMediaCategoryMetrics('r2', 'Cloudflare R2 Storage', r2Stats),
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
        ...buildMediaCategoryMetrics('supabase', 'Supabase Storage', supabaseStats),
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
                  <AtomicSubMetric
                    key={metric.label}
                    label={metric.label}
                    value={metric.value}
                    purge={metric.purge}
                  />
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
