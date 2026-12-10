'use client';

import { useState } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ExternalLinkIcon,
  MoreVerticalIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react';
import {
  getSocialPlatformLabel,
  SocialPlatformLogo,
  type SocialLinkRecord,
} from '@/entities/social-link';
import { triggerJsonDownload } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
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

export type SocialRowActionKind = 'toggle' | 'up' | 'down' | 'delete';

interface SocialLinkRowProps {
  item: SocialLinkRecord;
  isFirst: boolean;
  isLast: boolean;
  busyKind: SocialRowActionKind | null;
  globalBusy: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onMove: (direction: 'up' | 'down') => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function SocialLinkRow({
  item,
  isFirst,
  isLast,
  busyKind,
  globalBusy,
  onToggleEnabled,
  onMove,
  onEdit,
  onDelete,
}: SocialLinkRowProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const rowBusy = busyKind !== null || globalBusy;

  return (
    <GroupedListItem className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <SocialPlatformLogo platformKey={item.platformKey} dimmed={!item.isEnabled} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-sm font-medium text-foreground">{item.title}</span>
            <span className="text-xs text-muted-foreground">
              · {getSocialPlatformLabel(item.platformKey)}
            </span>
            {item.subtitle ? (
              <span className="text-xs text-muted-foreground">· {item.subtitle}</span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.url}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <div className="hidden items-center gap-1.5 md:flex">
          <ActionIconButton
            label={`Naikkan urutan ${item.title}`}
            variant="outline"
            disabled={rowBusy || isFirst}
            loading={busyKind === 'up'}
            onClick={() => onMove('up')}
            icon={<ArrowUpIcon className="size-4" aria-hidden="true" />}
          />

          <ActionIconButton
            label={`Turunkan urutan ${item.title}`}
            variant="outline"
            disabled={rowBusy || isLast}
            loading={busyKind === 'down'}
            onClick={() => onMove('down')}
            icon={<ArrowDownIcon className="size-4" aria-hidden="true" />}
          />
        </div>

        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex items-center gap-1.5 px-1" />}>
            {busyKind === 'toggle' ? <Spinner className="size-3.5 text-muted-foreground" /> : null}
            <Switch
              checked={item.isEnabled}
              disabled={rowBusy}
              aria-label={`Aktifkan atau matikan ${item.title}`}
              onCheckedChange={onToggleEnabled}
            />
          </TooltipTrigger>
          <TooltipContent>
            {item.isEnabled ? 'Tampil di halaman selesai' : 'Disembunyikan'}
          </TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={rowBusy}
                aria-label={`Menu tautan ${item.title}`}
              />
            }
          >
            {busyKind === 'delete' ? (
              <Spinner className="size-4" aria-hidden="true" />
            ) : (
              <MoreVerticalIcon className="size-4" aria-hidden="true" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              className="md:hidden"
              disabled={rowBusy || isFirst}
              onClick={() => onMove('up')}
            >
              <ArrowUpIcon aria-hidden="true" />
              Naikkan urutan
            </DropdownMenuItem>
            <DropdownMenuItem
              className="md:hidden"
              disabled={rowBusy || isLast}
              onClick={() => onMove('down')}
            >
              <ArrowDownIcon aria-hidden="true" />
              Turunkan urutan
            </DropdownMenuItem>
            <DropdownMenuSeparator className="md:hidden" />

            <DropdownMenuItem disabled={rowBusy} onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
              Ubah tautan
            </DropdownMenuItem>
            <DropdownMenuItem
              render={
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLinkIcon aria-hidden="true" />
                  Buka tautan
                </a>
              }
            />
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              disabled={rowBusy}
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2Icon aria-hidden="true" />
              Hapus permanen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ConfirmActionDialog
        open={confirmDeleteOpen}
        onOpenChange={(nextOpen) => {
          if (busyKind === 'delete') return;
          setConfirmDeleteOpen(nextOpen);
        }}
        title={`Hapus tautan "${item.title}"?`}
        description="Tautan ini akan dihapus permanen dan tidak lagi tampil di halaman selesai wawancara."
        confirmLabel="Hapus Permanen"
        pendingLabel="Menghapus..."
        variant="destructive"
        pending={busyKind === 'delete'}
        backupAction={{
          label: 'Backup & Hapus',
          onConfirmWithBackup: () => {
            triggerJsonDownload(item, `backup-sosmed-${item.platformKey}.json`);
            onDelete();
            setConfirmDeleteOpen(false);
          },
        }}
        onConfirm={async () => {
          onDelete();
          setConfirmDeleteOpen(false);
        }}
      />
    </GroupedListItem>
  );
}
