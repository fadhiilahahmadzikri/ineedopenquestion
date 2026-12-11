'use client';

import { useState } from 'react';
import {
  BellRingIcon,
  CloudUploadIcon,
  MoreVerticalIcon,
  RefreshCwIcon,
  SquareIcon,
  Trash2Icon,
} from 'lucide-react';
import { API_ROUTES, ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { cn, formatBytes, triggerJsonDownload } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { GroupedListItem } from '@/shared/ui/grouped-list';
import { Spinner } from '@/shared/ui/spinner';
import { Switch } from '@/shared/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import type { ArchiveOverviewData } from '../api/archive.client';
import type { MaskedDestination } from '../model/types';
import type { WebhookBackupJobState } from '../model/webhook-backup-provider';
import { InterviewScopeTopper } from './InterviewScopeTopper';
import { PlatformLogo } from './PlatformLogo';

interface DestinationRowProps {
  destination: MaskedDestination;
  interviews: ArchiveOverviewData['interviews'];
  interviewLinks: ArchiveOverviewData['interviewLinks'];
  pendingCount?: number;
  backupJob?: WebhookBackupJobState | null;
  busy: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onToggleInterviewLink: (interviewId: string, isActive: boolean) => void;
  onTest: () => Promise<void> | void;
  onBackup: () => void;
  onCancelBackup?: () => void;
  onDelete: () => void;
}

export function DestinationRow({
  destination,
  interviews,
  interviewLinks,
  pendingCount,
  backupJob = null,
  busy,
  onToggleEnabled,
  onToggleInterviewLink,
  onTest,
  onBackup,
  onCancelBackup,
  onDelete,
}: DestinationRowProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingEnabled, setPendingEnabled] = useState<boolean | null>(null);

  const linkMap = new Map(
    interviewLinks
      .filter((link) => link.destinationId === destination.id)
      .map((link) => [link.interviewId, link.isActive]),
  );
  const linkedInterviews = interviews.filter((interview) => linkMap.get(interview.id) === true);
  const linkedIdSet = new Set(linkedInterviews.map((interview) => interview.id));

  const isBackingUp = backupJob?.status === 'running';
  const credentialBroken = destination.credentialHealthy === false;
  const showScopeSelector = destination.isEnabled && !credentialBroken && interviews.length > 0;
  const showProgressBar = backupJob !== null && backupJob !== undefined;
  const hasBackupStatus =
    backupJob?.status === 'running' ||
    backupJob?.status === 'completed' ||
    backupJob?.status === 'error' ||
    (typeof pendingCount === 'number' && pendingCount > 0);
  const isIndeterminate =
    backupJob?.status === 'running' &&
    backupJob.totalFiles === 0 &&
    backupJob.processedFiles === 0;
  const progressPct =
    backupJob?.status === 'completed'
      ? 100
      : backupJob && backupJob.totalFiles > 0
        ? Math.min(100, Math.round((backupJob.processedFiles / backupJob.totalFiles) * 100))
        : 0;

  return (
    <GroupedListItem className="relative space-y-3 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PlatformLogo platform={destination.platform} dimmed={!destination.isEnabled} />

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-sm font-medium text-foreground">{destination.name}</span>
              {credentialBroken ? (
                <Badge variant="squircleDestructive">Kredensial tidak cocok</Badge>
              ) : null}
              <span className="text-xs text-muted-foreground">
                · {formatArchivePlatformLabel(destination.platform)} · Maks{' '}
                {formatBytes(ARCHIVE_LIMITS.PLATFORMS[destination.platform].maxPartBytes)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {destination.maskedTarget}
            </p>
            {credentialBroken ? (
              <p className="mt-0.5 text-[11px] text-destructive">
                Kunci SESSION_TOKEN_PEPPER tidak cocok — hubungkan ulang saluran sebelum backup.
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex items-center" />}>
              <Switch
                checked={destination.isEnabled}
                disabled={busy || isBackingUp}
                aria-label={`Aktifkan atau matikan ${destination.name}`}
                onCheckedChange={(checked) => setPendingEnabled(checked)}
              />
            </TooltipTrigger>
            <TooltipContent>
              {destination.isEnabled ? 'Aktif · Klik untuk nonaktifkan' : 'Nonaktif'}
            </TooltipContent>
          </Tooltip>

          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger
                render={
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={busy}
                        aria-label={`Menu saluran ${destination.name}`}
                      />
                    }
                  />
                }
              >
                {busy ? (
                  <Spinner className="size-4" />
                ) : (
                  <MoreVerticalIcon className="size-4" aria-hidden="true" />
                )}
              </TooltipTrigger>
              <TooltipContent>Opsi saluran</TooltipContent>
            </Tooltip>

            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                disabled={busy || (!isBackingUp && (!destination.isEnabled || credentialBroken))}
                onClick={isBackingUp ? onCancelBackup : onBackup}
              >
                {isBackingUp ? (
                  <>
                    <SquareIcon className="size-3.5 fill-current" aria-hidden="true" />
                    Batalkan backup
                  </>
                ) : (
                  <>
                    <CloudUploadIcon aria-hidden="true" />
                    Backup
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={busy || isBackingUp || credentialBroken}
                icon={<BellRingIcon aria-hidden="true" />}
                onAsyncClick={onTest}
              >
                Tes kirim
              </DropdownMenuItem>
              {destination.platform === 'google_drive' ? (
                <DropdownMenuItem
                  disabled={busy || isBackingUp}
                  render={
                    <a
                      href={`${API_ROUTES.ADMIN_ARCHIVE_GDRIVE_AUTH}?reconnectDestinationId=${encodeURIComponent(destination.id)}`}
                    />
                  }
                >
                  <RefreshCwIcon aria-hidden="true" />
                  Hubungkan ulang Google
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={busy || isBackingUp}
                onClick={() => setConfirmOpen(true)}
              >
                <Trash2Icon aria-hidden="true" />
                Hapus saluran
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {showScopeSelector || hasBackupStatus ? (
        <div className="space-y-1.5 border-t border-border/50 pt-2.5 text-xs">
          {showScopeSelector ? (
            <div className="-mx-2">
              <InterviewScopeTopper
                interviews={interviews}
                linkedIds={linkedIdSet}
                disabled={busy || isBackingUp}
                onToggleInterviewLink={onToggleInterviewLink}
              />
            </div>
          ) : null}

          {hasBackupStatus ? (
            <div className="flex justify-end">
              {backupJob?.status === 'running' ? (
                <span className="text-[11px] tabular-nums text-primary">
                  {backupJob.totalFiles > 0
                    ? `Membackup ${backupJob.processedFiles}/${backupJob.totalFiles} file`
                    : 'Mengirim ZIP backup…'}
                </span>
              ) : backupJob?.status === 'completed' ? (
                <span className="text-[11px] tabular-nums text-primary">
                  Terkirim {backupJob.processedFiles} file
                </span>
              ) : backupJob?.status === 'error' ? (
                <span className="max-w-64 truncate text-[11px] text-destructive">
                  {backupJob.errorMessage ?? 'Gagal mengirim backup'}
                </span>
              ) : typeof pendingCount === 'number' && pendingCount > 0 ? (
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {pendingCount} file siap backup
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {showProgressBar ? (
        <div
          role="progressbar"
          aria-label={`Progress backup ${destination.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-primary/15"
        >
          <div
            className={cn(
              'h-full transition-all duration-300 ease-out',
              backupJob?.status === 'error' ? 'bg-destructive' : 'bg-primary',
              isIndeterminate ? 'w-1/3 animate-pulse' : '',
            )}
            style={
              backupJob?.status === 'error'
                ? { width: '100%' }
                : isIndeterminate
                  ? undefined
                  : { width: `${progressPct}%` }
            }
          />
        </div>
      ) : null}

      <ConfirmActionDialog
        open={pendingEnabled !== null}
        onOpenChange={(open) => {
          if (!open) setPendingEnabled(null);
        }}
        title={
          pendingEnabled
            ? `Aktifkan saluran "${destination.name}"?`
            : `Nonaktifkan saluran "${destination.name}"?`
        }
        description={
          pendingEnabled
            ? 'Saluran ini akan kembali menerima pengiriman arsip baru.'
            : 'Saluran ini tidak akan menerima pengiriman arsip otomatis maupun manual hingga diaktifkan kembali.'
        }
        confirmLabel={pendingEnabled ? 'Aktifkan' : 'Nonaktifkan'}
        pending={busy}
        onConfirm={() => {
          if (pendingEnabled !== null) {
            const next = pendingEnabled;
            setPendingEnabled(null);
            onToggleEnabled(next);
          }
        }}
      />

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Hapus saluran “${destination.name}”?`}
        description="Saluran ini tidak akan menerima paket arsip audio lagi setelah dihapus. File arsip yang sudah pernah terkirim sebelumnya tetap tersimpan di platform tujuan."
        confirmLabel="Hapus Saluran"
        variant="destructive"
        pending={busy}
        backupAction={{
          label: 'Backup & Hapus',
          onConfirmWithBackup: () => {
            triggerJsonDownload(destination, `backup-saluran-${destination.platform}.json`);
            setConfirmOpen(false);
            onDelete();
          },
        }}
        onConfirm={() => {
          setConfirmOpen(false);
          onDelete();
        }}
      />
    </GroupedListItem>
  );
}
