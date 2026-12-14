'use client';

import { useState } from 'react';
import {
  ActivityIcon,
  KeyRoundIcon,
  MoreVerticalIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from 'lucide-react';
import type { MaskedSttConnector, SttConnectorHealth } from '@/shared/lib/stt';
import { cn } from '@/shared/lib/utils';
import { ArchivePlatformLogo } from '@/shared/ui/archive-platform-logo';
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

interface SttConnectorRowProps {
  connector: MaskedSttConnector;
  busy?: boolean;
  onToggleEnabled: (enabled: boolean) => Promise<void>;
  onTest: () => Promise<void>;
  onResetHealth: () => Promise<void>;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}

const HEALTH_BADGE_META: Record<
  SttConnectorHealth,
  {
    label: string;
    variant: 'squircleEmerald' | 'squircleAmber' | 'squircleDestructive' | 'squircleNeutral';
  }
> = {
  ready: { label: 'Siap', variant: 'squircleEmerald' },
  cooldown: { label: 'Jeda Rate Limit', variant: 'squircleAmber' },
  quota_exhausted: { label: 'Kuota Habis', variant: 'squircleDestructive' },
  invalid_key: { label: 'Key Tidak Valid', variant: 'squircleDestructive' },
  disabled: { label: 'Nonaktif', variant: 'squircleNeutral' },
};

function formatLastUsedLabel(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SttConnectorRow({
  connector,
  busy = false,
  onToggleEnabled,
  onTest,
  onResetHealth,
  onEdit,
  onDelete,
}: SttConnectorRowProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const badge = HEALTH_BADGE_META[connector.health];
  const hasBlockedHealth =
    connector.health === 'cooldown' ||
    connector.health === 'quota_exhausted' ||
    connector.health === 'invalid_key';
  const lastUsed = formatLastUsedLabel(connector.lastUsedAt);

  return (
    <GroupedListItem className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <ArchivePlatformLogo
            platform="groq"
            dimmed={!connector.isEnabled}
            className="mt-0.5"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                title={connector.name}
                className={cn(
                  'max-w-full truncate text-sm font-medium text-foreground',
                  !connector.isEnabled && 'text-muted-foreground',
                )}
              >
                {connector.name}
              </span>
              <Badge variant={badge.variant}>{badge.label}</Badge>
              <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                <KeyRoundIcon className="size-3" aria-hidden="true" />
                {connector.maskedKey}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span>Groq Whisper</span>
              <span>{connector.usageCount.toLocaleString('id-ID')} permintaan</span>
              {lastUsed ? <span>Terakhir dipakai {lastUsed}</span> : <span>Belum pernah dipakai</span>}
            </div>

            {connector.lastErrorMessage && hasBlockedHealth ? (
              <p className="mt-1 text-[11px] leading-snug text-amber-700 dark:text-amber-300">
                {connector.lastErrorMessage}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex items-center" />}>
              <Switch
                checked={connector.isEnabled}
                disabled={busy}
                aria-label={`Aktifkan atau nonaktifkan ${connector.name}`}
                onCheckedChange={(checked) => void onToggleEnabled(checked)}
              />
            </TooltipTrigger>
            <TooltipContent>
              {connector.isEnabled ? 'Aktif · Klik untuk nonaktifkan' : 'Nonaktif'}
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
                        aria-label={`Menu koneksi ${connector.name}`}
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
              <TooltipContent>Opsi koneksi Groq</TooltipContent>
            </Tooltip>

            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                disabled={busy}
                icon={<ActivityIcon aria-hidden="true" />}
                pendingLabel="Menguji koneksi..."
                onAsyncClick={onTest}
              >
                Tes koneksi
              </DropdownMenuItem>
              <DropdownMenuItem disabled={busy} onClick={onEdit}>
                <PencilIcon aria-hidden="true" />
                Edit koneksi
              </DropdownMenuItem>
              {hasBlockedHealth ? (
                <DropdownMenuItem
                  disabled={busy}
                  icon={<RotateCcwIcon aria-hidden="true" />}
                  pendingLabel="Mereset..."
                  onAsyncClick={onResetHealth}
                >
                  Reset status limit
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={busy}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2Icon aria-hidden="true" />
                Hapus koneksi
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ConfirmActionDialog
        open={confirmDeleteOpen}
        onOpenChange={(nextOpen) => {
          if (deleting) return;
          setConfirmDeleteOpen(nextOpen);
        }}
        title={`Hapus koneksi "${connector.name}"?`}
        description="API key terenkripsi ini akan dihapus dari organisasi Anda. Jika tersisa satu key, mode Round Robin otomatis dimatikan."
        variant="destructive"
        confirmLabel="Hapus Koneksi"
        pendingLabel="Menghapus..."
        pending={deleting}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await onDelete();
            setConfirmDeleteOpen(false);
          } finally {
            setDeleting(false);
          }
        }}
      />
    </GroupedListItem>
  );
}
