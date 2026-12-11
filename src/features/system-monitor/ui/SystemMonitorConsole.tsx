'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ActivityIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  PlayIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
  XCircleIcon,
  XIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  SupabaseQuotaKpiGrid,
  type AudioStorageStats,
  type SupabaseDatabaseQuotaStats,
} from '@/entities/answer';
import { useAdminLivePresence } from '@/entities/session';
import { ApiHttpError } from '@/shared/api';
import { ARCHIVE_LIMITS, PAGE_ROUTES } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { Facet } from '@/shared/ui/facet';
import {
  GroupedList,
  GroupedListItem,
  GroupedSection,
  GroupedSectionSlot,
} from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import {
  fetchSystemMonitorOverviewClient,
  pingKeepaliveNowClient,
  triggerDbBackupClient,
} from '../api/system-monitor.client';
import type { SystemMonitorOverview } from '../model/types';
import { GroqQuotaMonitorSection } from './GroqQuotaMonitorSection';

type BackupStatusFilter = 'all' | 'success' | 'failed' | 'drill_failed';

const BACKUP_FILTER_OPTIONS: ReadonlyArray<{ value: BackupStatusFilter; label: string }> = [
  { value: 'all', label: 'Semua Riwayat' },
  { value: 'success', label: 'Berhasil' },
  { value: 'failed', label: 'Gagal' },
  { value: 'drill_failed', label: 'Restore Drill Gagal' },
];

export interface SystemMonitorQuotaSlotProps {
  storage: AudioStorageStats;
  database: SupabaseDatabaseQuotaStats;
  onRefresh: () => Promise<void>;
}

export function SystemMonitorConsole({
  initialOverview,
  renderQuotaSection,
}: {
  initialOverview: SystemMonitorOverview;
  renderQuotaSection?: (ctx: SystemMonitorQuotaSlotProps) => ReactNode;
}) {
  const { subscribeDbChanges } = useAdminLivePresence();
  const [overview, setOverview] = useState<SystemMonitorOverview>(initialOverview);
  const [pinging, setPinging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [triggeringBackup, setTriggeringBackup] = useState(false);
  const [includeDrill, setIncludeDrill] = useState(false);
  const [backupQuery, setBackupQuery] = useState('');
  const [backupFilter, setBackupFilter] = useState<BackupStatusFilter>('all');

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

  async function handleTriggerBackupNow() {
    setTriggeringBackup(true);
    try {
      const res = await triggerDbBackupClient(includeDrill);
      toast.success(
        `Workflow backup (${res.workflow}) dipicu${res.drill ? ' dengan restore drill' : ''}. Tunggu 1-2 menit lalu muat ulang.`,
      );
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal memicu workflow backup GitHub Actions.',
      );
    } finally {
      setTriggeringBackup(false);
    }
  }

  const latestBackup = overview.backupRuns[0] ?? null;
  const latestBackupStale = latestBackup?.stale ?? false;

  const filteredBackupRuns = useMemo(() => {
    const q = backupQuery.trim().toLowerCase();
    return overview.backupRuns.filter((run) => {
      if (backupFilter === 'success' && run.status !== 'success') return false;
      if (backupFilter === 'failed' && run.status !== 'failed') return false;
      if (backupFilter === 'drill_failed' && run.drillPassed !== false) return false;
      if (!q) return true;
      return (
        run.runId.toLowerCase().includes(q) ||
        (run.fileName?.toLowerCase().includes(q) ?? false) ||
        run.stage.toLowerCase().includes(q)
      );
    });
  }, [overview.backupRuns, backupFilter, backupQuery]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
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
          size="default"
          disabled={refreshing}
          onClick={() => void refreshOverview()}
          className="h-10 max-md:h-11 max-md:w-full"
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
            <Badge variant={overview.keepalive.stale ? 'destructive' : 'success'}>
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
            <div className="flex items-start gap-3">
              <SkeuomorphicShelter
                size="md"
                tone={
                  overview.keepalive
                    ? overview.keepalive.stale
                      ? 'danger'
                      : 'success'
                    : 'neutral'
                }
              >
                <ActivityIcon className="size-4" aria-hidden="true" />
              </SkeuomorphicShelter>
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
                    <p className="text-xs text-muted-foreground">
                      Jadwal otomatis: GitHub Actions (09:23 &amp; 21:23 WIB) · Vercel Cron (02:00 WIB)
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

            <Button
              type="button"
              size="default"
              disabled={pinging}
              onClick={() => void handlePingNow()}
              className="h-10 max-md:h-11 max-md:w-full"
            >
              {pinging ? <Spinner data-icon="inline-start" /> : null}
              Ping Sekarang
            </Button>
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Ringkasan Kuota Penyimpanan & Database"
        description="Pemakaian bucket object storage Cloudflare R2, Supabase Storage, dan database PostgreSQL."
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
        {renderQuotaSection ? (
          renderQuotaSection({
            storage: overview.storage,
            database: overview.database,
            onRefresh: refreshOverview,
          })
        ) : (
          <SupabaseQuotaKpiGrid stats={overview.storage} dbStats={overview.database} />
        )}
      </GroupedSection>

      <GroqQuotaMonitorSection budget={overview.groqBudget} />

      <GroupedSection
        title="Riwayat Full DB Backup (GitHub Actions)"
        description="Snapshot pg_dump terenkripsi age yang diunggah ke Google Drive oleh workflow terjadwal maupun pemicu manual."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
              <Checkbox
                checked={includeDrill}
                onCheckedChange={(checked) => setIncludeDrill(checked === true)}
              />
              <span>Dengan Restore Drill</span>
            </label>
            <Button
              type="button"
              size="default"
              disabled={triggeringBackup}
              onClick={() => void handleTriggerBackupNow()}
              className="h-10 max-md:h-11 max-md:w-full"
            >
              {triggeringBackup ? (
                <Spinner className="size-3.5" />
              ) : (
                <PlayIcon data-icon="inline-start" aria-hidden="true" />
              )}
              Backup Sekarang
            </Button>
          </div>
        }
      >
        {latestBackupStale ? (
          <Alert variant="destructive" className="mb-1.5 px-(--section-card-px) py-3">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription className="text-xs">
              Backup full DB terakhir sudah melewati {ARCHIVE_LIMITS.KEEPALIVE_STALE_HOURS} jam.
              Periksa workflow GitHub Actions Anda.
            </AlertDescription>
          </Alert>
        ) : null}

        {overview.backupRuns.length > 0 ? (
          <GroupedSectionSlot className="flex items-center gap-2 pt-0.5 pb-1.5">
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={backupQuery}
                onChange={(e) => setBackupQuery(e.target.value)}
                placeholder="Cari file backup atau Run ID..."
                aria-label="Cari riwayat backup database"
                className="h-10 pr-9 pl-10 max-md:h-11"
              />
              {backupQuery ? (
                <button
                  type="button"
                  onClick={() => setBackupQuery('')}
                  aria-label="Hapus pencarian backup"
                  className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <Facet
              groups={[
                {
                  id: 'backupStatus',
                  label: 'Status Backup',
                  type: 'single',
                  value: backupFilter,
                  options: BACKUP_FILTER_OPTIONS,
                  onChange: (value) => {
                    if (
                      value === 'all' ||
                      value === 'success' ||
                      value === 'failed' ||
                      value === 'drill_failed'
                    ) {
                      setBackupFilter(value);
                    }
                  },
                },
              ]}
              activeCount={backupFilter === 'all' ? 0 : 1}
              onReset={() => {
                setBackupQuery('');
                setBackupFilter('all');
              }}
              title="Filter Riwayat Backup"
              description="Saring riwayat backup database berdasarkan status eksekusi."
              triggerLabel="Filter status backup database"
            />
          </GroupedSectionSlot>
        ) : null}

        <GroupedList>
          {overview.backupRuns.length === 0 ? (
            <GroupedListItem className="px-0 py-0 sm:py-0">
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="emblem" emblemSize="md" />
                  <EmptyTitle>Belum ada laporan backup GitHub Actions</EmptyTitle>
                  <EmptyDescription>
                    Aktifkan secrets <code>BACKUP_REPORT_SECRET</code>, <code>SUPABASE_DB_URL</code>,{' '}
                    <code>AGE_RECIPIENT</code>, dan <code>RCLONE_CONF</code> agar snapshot{' '}
                    <code>/api/backup/report</code> tercatat otomatis.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </GroupedListItem>
          ) : filteredBackupRuns.length === 0 ? (
            <GroupedListItem className="px-0 py-0 sm:py-0">
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="emblem" emblemSize="md" />
                  <EmptyTitle>Riwayat backup tidak ditemukan</EmptyTitle>
                  <EmptyDescription>
                    Tidak ada riwayat backup yang cocok dengan filter atau kata kunci pencarian saat
                    ini.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    className="max-md:min-h-11"
                    onClick={() => {
                      setBackupQuery('');
                      setBackupFilter('all');
                    }}
                  >
                    Tampilkan Semua
                  </Button>
                </EmptyContent>
              </Empty>
            </GroupedListItem>
          ) : (
            filteredBackupRuns.map((run) => (
              <GroupedListItem
                key={run.id}
                className="flex flex-wrap items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <SkeuomorphicShelter
                    size="sm"
                    tone={run.status === 'success' ? 'success' : 'danger'}
                  >
                    {run.status === 'success' ? (
                      <CheckCircle2Icon className="size-4" aria-hidden="true" />
                    ) : (
                      <XCircleIcon className="size-4" aria-hidden="true" />
                    )}
                  </SkeuomorphicShelter>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {run.fileName ?? `Run #${run.runId}`}
                      </span>
                      <Badge variant={run.status === 'success' ? 'success' : 'destructive'}>
                        {run.status === 'success' ? 'Berhasil' : `Gagal (${run.stage})`}
                      </Badge>
                      {run.drillPassed !== null ? (
                        <Badge variant={run.drillPassed ? 'squircleEmerald' : 'destructive'}>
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
