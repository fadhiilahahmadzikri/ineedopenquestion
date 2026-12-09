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

interface SocialLinkRowProps {
  item: SocialLinkRecord;
  isFirst: boolean;
  isLast: boolean;
  busy: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onMove: (direction: 'up' | 'down') => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function SocialLinkRow({
  item,
  isFirst,
  isLast,
  busy,
  onToggleEnabled,
  onMove,
  onEdit,
  onDelete,
}: SocialLinkRowProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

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
          <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">{item.url}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="max-md:size-10"
          disabled={busy || isFirst}
          aria-label={`Naikkan urutan ${item.title}`}
          onClick={() => onMove('up')}
        >
          <ArrowUpIcon className="size-4" aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="max-md:size-10"
          disabled={busy || isLast}
          aria-label={`Turunkan urutan ${item.title}`}
          onClick={() => onMove('down')}
        >
          <ArrowDownIcon className="size-4" aria-hidden="true" />
        </Button>

        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex items-center px-1" />}>
            <Switch
              checked={item.isEnabled}
              disabled={busy}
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
                variant="ghost"
                size="icon-sm"
                className="max-md:size-10"
                disabled={busy}
                aria-label={`Menu tautan ${item.title}`}
              />
            }
          >
            {busy ? (
              <Spinner className="size-4" />
            ) : (
              <MoreVerticalIcon className="size-4" aria-hidden="true" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={onEdit}>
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
            <DropdownMenuItem variant="destructive" onClick={() => setConfirmDeleteOpen(true)}>
              <Trash2Icon aria-hidden="true" />
              Hapus permanen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ConfirmActionDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={`Hapus tautan "${item.title}"?`}
        description="Tautan ini akan dihapus permanen dan tidak lagi tampil di halaman selesai wawancara."
        confirmLabel="Hapus Permanen"
        variant="destructive"
        pending={busy}
        onConfirm={async () => {
          onDelete();
          setConfirmDeleteOpen(false);
        }}
      />
    </GroupedListItem>
  );
}
