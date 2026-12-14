'use client';

import { useState } from 'react';
import {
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
import { useSortableRow } from '@/shared/lib/hooks';
import { cn, triggerJsonDownload } from '@/shared/lib/utils';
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
import { SortableDragHandle } from '@/shared/ui/sortable-list';
import { Spinner } from '@/shared/ui/spinner';
import { Switch } from '@/shared/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

export type SocialRowActionKind = 'toggle' | 'reorder' | 'delete';

interface SocialLinkRowProps {
  item: SocialLinkRecord;
  reorderDisabled: boolean;
  busyKind: SocialRowActionKind | null;
  globalBusy: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function SocialLinkRow({
  item,
  reorderDisabled,
  busyKind,
  globalBusy,
  onToggleEnabled,
  onEdit,
  onDelete,
}: SocialLinkRowProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const rowBusy = busyKind !== null || globalBusy;

  const { attributes, listeners, setNodeRef, transformStyle, transition, isDragging } =
    useSortableRow({
      id: item.id,
      disabled: rowBusy || reorderDisabled,
    });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: transformStyle,
        transition,
      }}
      className={cn(
        'relative z-0',
        isDragging && 'z-20 rounded-xl bg-card/95 shadow-lg ring-1 ring-primary/40',
      )}
    >
      <GroupedListItem className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <SocialPlatformLogo platformKey={item.platformKey} dimmed={!item.isEnabled} />

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span
                title={item.title}
                className="max-w-full truncate text-sm font-medium text-foreground"
              >
                {item.title}
              </span>
              <span className="text-xs text-muted-foreground">
                · {getSocialPlatformLabel(item.platformKey)}
              </span>
              {item.subtitle ? (
                <span
                  title={item.subtitle}
                  className="max-w-56 truncate text-xs text-muted-foreground"
                >
                  · {item.subtitle}
                </span>
              ) : null}
            </div>
            <p title={item.url} className="mt-0.5 truncate text-xs text-muted-foreground">
              {item.url}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <SortableDragHandle
            attributes={attributes}
            listeners={listeners}
            disabled={rowBusy || reorderDisabled}
            ariaLabel={`Geser urutan ${item.title}`}
            title={
              reorderDisabled ? 'Pengurutan sedang tidak tersedia' : 'Seret untuk mengubah urutan'
            }
          />

          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex items-center gap-1.5 px-1" />}>
              {busyKind === 'toggle' || busyKind === 'reorder' ? (
                <Spinner className="size-3.5 text-muted-foreground" />
              ) : null}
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
            <Tooltip>
              <TooltipTrigger
                render={
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={rowBusy}
                        aria-label={`Menu tautan ${item.title}`}
                        className="max-md:size-11"
                      />
                    }
                  />
                }
              >
                {busyKind === 'delete' ? (
                  <Spinner className="size-4" aria-hidden="true" />
                ) : (
                  <MoreVerticalIcon className="size-4" aria-hidden="true" />
                )}
              </TooltipTrigger>
              <TooltipContent>Opsi tautan</TooltipContent>
            </Tooltip>

            <DropdownMenuContent align="end" className="w-44">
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
    </div>
  );
}
